#!/usr/bin/env python3
"""
Migurdex ile bir bölümün Türkçe video adreslerini çözer ve siteye geri gönderir.

GitHub Actions içinde çalışır (bkz. .github/workflows/player-resolve.yml). Site tarafı önbellekte
taze kaynak bulamayınca workflow'u tetikler; bu betik Migurdex'in hazır Linux paketini indirir,
yerel HTTP API'sini başlatır, 14 Türk sağlayıcıda arar ve çözülen doğrudan m3u8/mp4 adreslerini
HMAC imzasıyla `/api/player/bridge-callback` uç noktasına gönderir.

Migurdex: https://github.com/roxyrekt/Migurdex (GPL-3.0)

Girdi (ortam değişkenleri): ANIME_ID, EPISODE, TITLES (JSON dizi), CALLBACK_URL, PLAYER_SECRET.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

ARCHIVE_URL = os.environ.get(
    "MIGURDEX_ARCHIVE_URL",
    "https://github.com/roxyrekt/Migurdex/releases/latest/download/migurdex-linux-x64.tar.gz",
)
HOME_DIR = Path(os.environ.get("MIGURDEX_HOME", "/tmp/migurdex"))
API_HOST = os.environ.get("MIGURDEX_HOST", "127.0.0.1")
API_PORT = int(os.environ.get("MIGURDEX_PORT", "7045"))
API_BASE = f"http://{API_HOST}:{API_PORT}"

# Tür sağlayıcılar; sıra yalnızca eşit başlık eşleşmesinde tercih olarak kullanılır.
PROVIDER_PRIORITY = [
    "TurkAnime",
    "AniHub",
    "Animexe",
    "AnimPow",
    "TRAnimeci",
    "TrAnimeIzle",
    "Anizm",
    "Acheriya",
    "AsyaAnimeleri",
    "CizgiMax",
    "SonAnime",
    "OpenAnime",
    # Anizium bilinçli olarak listede yok: ücretli bir kaynak, çekmek sorun çıkarıyor.
    "Animim",
    "AnimeciX",
]

# Birden çok sağlayıcıdan toplanır: biri "video silindi" derse elde yedek kalsın.
MAX_SOURCES = 8
MAX_TITLES = 2
MAX_CANDIDATES = 8
# Silinmiş/hazırlanmamış hoster'lar 5–20 saniyelik yer tutucu döndürür.
MIN_DURATION_SECONDS = 90
MIN_FILE_BYTES = 3_000_000
MATCH_THRESHOLD = 0.45
SEARCH_TIMEOUT = 90
DETAIL_TIMEOUT = 60
SOURCES_TIMEOUT = 150
PROBE_TIMEOUT = 10
API_BOOT_TIMEOUT = 90
# Tüm çözümleme için üst sınır: oynatıcı çok beklemesin.
TOTAL_BUDGET_SECONDS = 240
DEFAULT_TTL_SECONDS = 2 * 3600
EXPIRY_MARGIN_SECONDS = 300

DEADLINE = time.monotonic() + TOTAL_BUDGET_SECONDS

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
FOREIGN_MARKERS = ("eng", "ger", "deu", "pol", "spa", "esp", "fre", "fra", "ita", "rus", "jap", "ara", "hin")
TURKISH_MARKERS = ("tur", "türk", "trsub", "trdub", "altyazı")


def log(message: str) -> None:
    print(f"[resolve] {message}", flush=True)


# --------------------------------------------------------------------- Migurdex


def fetch_text(url: str, referer: str | None, limit: int = 1_500_000) -> str | None:
    headers = {"user-agent": USER_AGENT, "accept": "*/*"}
    if referer:
        headers["referer"] = referer
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=PROBE_TIMEOUT) as response:
            return response.read(limit).decode("utf-8", "replace")
    except Exception:
        return None


def hls_duration(url: str, referer: str | None, depth: int = 0) -> float | None:
    """m3u8'in ilk varyantının toplam süresini saniye cinsinden tahmin eder."""
    if depth > 2:
        return None
    text = fetch_text(url, referer)
    if not text or not text.lstrip().startswith("#EXTM3U"):
        return None
    if "#EXT-X-STREAM-INF" in text:
        variants = [line.strip() for line in text.splitlines() if line.strip() and not line.startswith("#")]
        if not variants:
            return None
        return hls_duration(urllib.parse.urljoin(url, variants[0]), referer, depth + 1)
    seconds = sum(float(value) for value in re.findall(r"#EXTINF:([0-9.]+)", text))
    return seconds or None


def mp4_size(url: str, referer: str | None) -> int | None:
    """Dosya boyutu (byte); sunucu Range'e content-range döndürmezse content-length'e düşülür."""
    headers = {"user-agent": USER_AGENT, "accept": "*/*", "range": "bytes=0-0"}
    if referer:
        headers["referer"] = referer
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=PROBE_TIMEOUT) as response:
            content_range = response.headers.get("content-range") or ""
            match = re.search(r"/(\d+)$", content_range)
            if match:
                return int(match.group(1))
            length = response.headers.get("content-length")
            return int(length) if length and length.isdigit() else None
    except Exception:
        return None


def looks_real(source: dict) -> bool:
    """Yer tutucu ("bu video silindi") kaynakları eler."""
    referer = (source.get("headers") or {}).get("Referer")
    if source["type"] == "hls":
        duration = hls_duration(source["url"], referer)
        if duration is None:
            return True  # süre okunamadı: HTTP yoklamasına güvenilir
        return duration >= MIN_DURATION_SECONDS
    size = mp4_size(source["url"], referer)
    if size is None:
        return True
    return size >= MIN_FILE_BYTES


def api_binary() -> Path:
    return HOME_DIR / "api" / "Migurdex.Api"


def ensure_migurdex() -> Path:
    """Hazır Linux paketini indirip açar; zaten varsa tekrar indirmez."""
    binary = api_binary()
    if binary.exists():
        return binary

    HOME_DIR.mkdir(parents=True, exist_ok=True)
    archive = Path(tempfile.gettempdir()) / "migurdex-linux-x64.tar.gz"
    if not archive.exists():
        log(f"indiriliyor: {ARCHIVE_URL}")
        request = urllib.request.Request(ARCHIVE_URL, headers={"user-agent": USER_AGENT})
        with urllib.request.urlopen(request, timeout=180) as response, archive.open("wb") as handle:
            shutil.copyfileobj(response, handle)
    log(f"açılıyor: {archive} ({archive.stat().st_size // 1_048_576} MB)")
    with tarfile.open(archive) as tar:
        tar.extractall(HOME_DIR, filter="data")
    if not binary.exists():
        raise RuntimeError("Migurdex paketi açıldı ama api/Migurdex.Api bulunamadı")
    binary.chmod(0o755)
    return binary


class Api:
    def __init__(self) -> None:
        self.process: subprocess.Popen[bytes] | None = None

    def start(self) -> None:
        ensure_migurdex()
        env = os.environ.copy()
        env["ASPNETCORE_URLS"] = API_BASE
        env["DOTNET_NOLOGO"] = "1"
        env["DOTNET_CLI_TELEMETRY_OPTOUT"] = "1"
        log_file = Path(tempfile.gettempdir()) / "migurdex-api.log"
        handle = log_file.open("wb")
        self.process = subprocess.Popen(
            [str(api_binary())],
            cwd=str(HOME_DIR / "api"),
            env=env,
            stdout=handle,
            stderr=subprocess.STDOUT,
        )
        deadline = time.monotonic() + API_BOOT_TIMEOUT
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                raise RuntimeError(f"Migurdex API kapandı (log: {log_file})")
            try:
                health = self.get("/health", timeout=5)
            except Exception:
                time.sleep(1.5)
                continue
            log(f"API hazır: sürüm {health.get('version')} · {health.get('providers')} sağlayıcı · {health.get('extractors')} extractor")
            return
        raise RuntimeError("Migurdex API zamanında açılmadı")

    def stop(self) -> None:
        if self.process and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                self.process.kill()

    @staticmethod
    def get(path: str, timeout: int) -> dict | list:
        request = urllib.request.Request(f"{API_BASE}{path}", headers={"accept": "application/json"})
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.loads(response.read().decode("utf-8"))


# ------------------------------------------------------------------- eşleştirme


def normalize(value: str) -> str:
    value = value.lower().replace("ı", "i")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def title_score(query: str, candidate: str) -> float:
    left, right = normalize(query), normalize(candidate)
    if not left or not right:
        return 0.0
    if left == right:
        return 1.0
    if right.startswith(left) or left.startswith(right):
        return 0.8
    left_tokens = set(left.split())
    right_tokens = right.split()
    hits = sum(1 for token in right_tokens if token in left_tokens)
    if not hits:
        return 0.0
    return 0.55 * (hits / max(len(left_tokens), len(right_tokens)))


def is_turkish(source: dict) -> bool:
    label = f"{source.get('quality') or ''} {source.get('hoster') or ''} {source.get('group') or ''}".lower()
    if any(marker in label for marker in TURKISH_MARKERS):
        return True
    return not any(marker in label for marker in FOREIGN_MARKERS)


def resolution(quality: str | None) -> int:
    match = re.search(r"(\d{3,4})p", quality or "")
    if match:
        return int(match.group(1))
    return 0


# ------------------------------------------------------------------ kaynak testi


def probe(source: dict) -> bool:
    headers = {"user-agent": USER_AGENT, "accept": "*/*"}
    referer = (source.get("headers") or {}).get("Referer")
    if referer:
        headers["referer"] = referer
    if source["type"] != "hls":
        headers["range"] = "bytes=0-2047"
    request = urllib.request.Request(source["url"], headers=headers, method="GET")
    try:
        with urllib.request.urlopen(request, timeout=PROBE_TIMEOUT) as response:
            if response.status not in (200, 206):
                return False
            head = response.read(1024)
    except Exception:
        return False
    if source["type"] == "hls":
        return head.lstrip().startswith(b"#EXTM3U")
    return len(head) > 0


def rank_sources(sources: list[dict]) -> list[dict]:
    with ThreadPoolExecutor(max_workers=min(6, len(sources))) as pool:
        alive = list(pool.map(probe, sources))
    for source, ok in zip(sources, alive):
        log(f"  yoklama: {source.get('server') or '?'} {source.get('quality') or ''} -> {'yanıt verdi' if ok else 'yanıt yok'}")
    ranked = [source for source, ok in zip(sources, alive) if ok] + [
        source for source, ok in zip(sources, alive) if not ok
    ]
    return ranked


# ------------------------------------------------------------------- çözümleme


def search_titles(titles: list[str]) -> list[dict]:
    """Tek aramada tüm sağlayıcılar taranır; her başlık için en iyi adaylar döner."""
    candidates: dict[tuple[str, str], dict] = {}
    for title in titles:
        if time.monotonic() > DEADLINE:
            break
        query = urllib.parse.quote(title)
        try:
            payload = Api.get(f"/api/v1/anime/search?q={query}", timeout=SEARCH_TIMEOUT)
        except Exception as error:
            log(f"arama hatası ({title}): {error!r}")
            continue
        if not isinstance(payload, list):
            continue
        for entry in payload:
            if not isinstance(entry, dict):
                continue
            provider = entry.get("provider")
            items = entry.get("data")
            if not provider or not isinstance(items, list):
                continue
            for item in items:
                if not isinstance(item, dict) or not isinstance(item.get("id"), str):
                    continue
                score = max(title_score(candidate, str(item.get("title") or "")) for candidate in titles)
                if score < MATCH_THRESHOLD:
                    continue
                key = (provider, item["id"])
                previous = candidates.get(key)
                if previous is None or previous["score"] < score:
                    priority = PROVIDER_PRIORITY.index(provider) if provider in PROVIDER_PRIORITY else len(PROVIDER_PRIORITY)
                    candidates[key] = {
                        "provider": provider,
                        "id": item["id"],
                        "title": item.get("title"),
                        "score": score,
                        "priority": priority,
                    }
    ordered = sorted(candidates.values(), key=lambda c: (-c["score"], c["priority"]))
    return ordered[:MAX_CANDIDATES]


def find_episode(provider: str, anime_id: str, episode: int) -> str | None:
    try:
        details = Api.get(
            f"/api/v1/anime/{urllib.parse.quote(provider)}/{urllib.parse.quote(anime_id, safe='')}",
            timeout=DETAIL_TIMEOUT,
        )
    except Exception as error:
        log(f"detay hatası ({provider}): {error!r}")
        return None
    episodes = details.get("episodes") if isinstance(details, dict) else None
    if not isinstance(episodes, list):
        return None
    exact = [item for item in episodes if isinstance(item, dict) and item.get("number") == episode]
    if not exact:
        return None
    # Tek sezon varsa doğrudan; çok sezonda ilk sezon tercih edilir.
    exact.sort(key=lambda item: item.get("season") or 1)
    episode_id = exact[0].get("id")
    return str(episode_id) if episode_id is not None else None


def playable_sources(provider: str, episode_id: str) -> list[dict]:
    query = urllib.parse.urlencode({"episodeId": episode_id})
    try:
        payload = Api.get(f"/api/v1/anime/{urllib.parse.quote(provider)}/sources?{query}", timeout=SOURCES_TIMEOUT)
    except Exception as error:
        log(f"kaynak hatası ({provider}): {error!r}")
        return []
    if not isinstance(payload, dict):
        return []

    resolved: list[dict] = []
    for item in payload.get("sources") or []:
        if not isinstance(item, dict):
            continue
        url = item.get("url")
        if not isinstance(url, str) or not url.startswith("https://"):
            continue
        kind = "hls" if (".m3u8" in urllib.parse.urlparse(url).path.lower() or str(item.get("type")).lower() == "m3u8") else "file"
        headers = item.get("headers") if isinstance(item.get("headers"), dict) else {}
        referer = headers.get("Referer") if isinstance(headers.get("Referer"), str) else None
        resolved.append(
            {
                "url": url,
                "type": kind,
                "server": item.get("hoster") if isinstance(item.get("hoster"), str) else None,
                "quality": item.get("quality") if isinstance(item.get("quality"), str) else None,
                "group": item.get("group") if isinstance(item.get("group"), str) else None,
                "headers": {"Referer": referer} if referer else None,
            }
        )
    resolved = [source for source in resolved if is_turkish(source)]
    # Yüksek çözünürlük önce; aynı çözünürlükte HLS (uyarlanabilir) tercih edilir.
    resolved.sort(key=lambda source: (resolution(source.get("quality")), source["type"] == "hls"), reverse=True)
    return resolved


def expiry_from_url(url: str) -> int:
    """İmzalı adresin ömrünü (saniye) çıkarır: `e` süre ya da bitiş damgası olabilir."""
    query = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    try:
        e_value = float(query.get("e", ["0"])[0] or 0)
        s_value = float(query.get("s", ["0"])[0] or 0)
    except ValueError:
        return DEFAULT_TTL_SECONDS

    ttl = DEFAULT_TTL_SECONDS
    if 0 < e_value < 86_400:
        ttl = e_value
    elif e_value > 1_000_000_000:
        ttl = e_value - time.time()
    elif s_value > 1_000_000_000 and 0 < e_value < 86_400:
        ttl = s_value + e_value - time.time()
    return int(max(300, min(12 * 3600, ttl)))


def resolve() -> dict | None:
    anime_id = int(os.environ["ANIME_ID"])
    episode = int(os.environ["EPISODE"])
    titles = [title for title in json.loads(os.environ["TITLES"]) if isinstance(title, str) and title.strip()][:MAX_TITLES]
    if not titles:
        return None

    api = Api()
    api.start()
    try:
        candidates = search_titles(titles)
        if not candidates:
            log("hiçbir sağlayıcıda başlık eşleşmedi")
            return None
        log("adaylar: " + ", ".join(f"{c['provider']}/{c['title']} ({c['score']:.2f})" for c in candidates))

        # Tek sağlayıcıya bağlı kalma: kaynaklar birden çok siteden toplanır.
        collected: dict[str, dict] = {}
        used: list[str] = []
        tried = 0
        for candidate in candidates:
            if time.monotonic() > DEADLINE:
                break
            # En az iki siteden kaynak toplanır: biri tamamen silkindiğinde elde yedek kalsın.
            if len(collected) >= MAX_SOURCES and tried >= 2:
                break
            tried += 1
            episode_id = find_episode(candidate["provider"], candidate["id"], episode)
            if not episode_id:
                log(f"{candidate['provider']}: {episode}. bölüm bulunamadı")
                continue
            found = playable_sources(candidate["provider"], episode_id)
            fresh = [source for source in found if source["url"] not in collected]
            if not fresh:
                log(f"{candidate['provider']}: yeni kaynak yok")
                continue
            added = 0
            for source in fresh:
                if len(collected) >= MAX_SOURCES:
                    break
                if not looks_real(source):
                    log(f"  elendi (silinmiş/yer tutucu): {source.get('server')} {source.get('quality')}")
                    continue
                collected[source["url"]] = source
                added += 1
            if added:
                used.append(candidate["provider"])
                log(f"{candidate['provider']}: {added} kaynak eklendi (toplam {len(collected)})")

        if not collected:
            return None

        sources = rank_sources(list(collected.values()))
        ttl = min(expiry_from_url(source["url"]) for source in sources)
        expires_at = int(time.time() + max(300, ttl - EXPIRY_MARGIN_SECONDS))
        provider = "+".join(used)[:40]
        log(f"{provider}: {len(sources)} Türkçe kaynak, ömür {ttl}s")
        return {
            "animeId": anime_id,
            "episode": episode,
            "provider": provider,
            "sources": [
                {
                    "url": source["url"],
                    "type": source["type"],
                    "server": source["server"],
                    "quality": source["quality"],
                    "referer": (source.get("headers") or {}).get("Referer"),
                }
                for source in sources
            ],
            "expiresAt": expires_at,
        }
    finally:
        api.stop()


# --------------------------------------------------------------------- callback


def callback_url() -> str:
    """`APP_URL` sonunda `/` olabiliyor: çift slash Next.js'te 308 yönlendirmesine yol açıyor."""
    raw = os.environ.get("CALLBACK_URL", "").strip()
    parts = urllib.parse.urlsplit(raw)
    path = re.sub(r"/{2,}", "/", parts.path)
    return urllib.parse.urlunsplit((parts.scheme, parts.netloc, path, parts.query, parts.fragment))


def post(payload: dict, url: str | None = None, hops: int = 0) -> int:
    target = url or callback_url()
    body = json.dumps(payload).encode()
    secret = os.environ["PLAYER_SECRET"].encode()
    signature = hmac.new(secret, body, hashlib.sha256).hexdigest()
    request = urllib.request.Request(
        target,
        data=body,
        method="POST",
        headers={"content-type": "application/json", "x-bridge-signature": signature},
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status
    except urllib.error.HTTPError as error:
        # urllib POST'ta 308/307'yi kendiliğinden takip etmiyor; yönlendirmeyi elle izliyoruz.
        location = error.headers.get("location") if error.headers else None
        if error.code in (301, 302, 307, 308) and location and hops < 2:
            log(f"yönlendirme ({error.code}) → {location}")
            return post(payload, urllib.parse.urljoin(target, location), hops + 1)
        detail = error.read().decode("utf-8", "replace")[:200]
        log(f"siteye gönderilemedi (http {error.code}): {detail}")
        if error.code == 403:
            log("PLAYER_SECRET iki tarafta farklı: Vercel ortam değişkeni ile depo gizli anahtarı aynı olmalı.")
        return error.code
    except Exception as error:  # ağ hatası
        log(f"siteye bağlanılamadı ({target}): {error}")
        return 0


def required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        log(f"eksik ortam değişkeni: {name}")
        sys.exit(2)
    return value


def main() -> int:
    anime_id = required("ANIME_ID")
    episode = required("EPISODE")
    required("TITLES")
    required("PLAYER_SECRET")
    required("CALLBACK_URL")

    try:
        payload = resolve()
    except Exception as error:  # beklenmeyen hata: oynatıcı sonsuza kadar beklemesin
        log(f"çözümleme hatası: {error!r}")
        payload = None

    if payload is None:
        log("hiçbir sağlayıcıdan doğrudan adres alınamadı")
        # Siteye kısa ömürlü "kaynak yok" işareti bırakılır: oynatıcı boşuna beklemesin.
        post({"animeId": int(anime_id), "episode": int(episode), "provider": "none", "sources": [], "error": "no_source"})
        return 1

    status = post(payload)
    log(f"siteye gönderildi (http {status})")
    return 0 if status < 400 else 1


def notify_failure() -> int:
    """Workflow herhangi bir adımda düşerse siteye "kaynak yok" işareti bırakır."""
    try:
        anime_id = int(os.environ.get("ANIME_ID", "0") or 0)
        episode = int(os.environ.get("EPISODE", "0") or 0)
    except ValueError:
        return 1
    if anime_id <= 0 or episode <= 0:
        log("bildirim için ANIME_ID/EPISODE eksik")
        return 1
    if not os.environ.get("PLAYER_SECRET") or not os.environ.get("CALLBACK_URL"):
        log("bildirim için PLAYER_SECRET/CALLBACK_URL eksik")
        return 1
    status = post({"animeId": anime_id, "episode": episode, "provider": "none", "sources": [], "error": "resolver_failed"})
    log(f"arıza bildirildi (http {status})")
    return 0


if __name__ == "__main__":
    if "--notify-failure" in sys.argv:
        sys.exit(notify_failure())
    sys.exit(main())
