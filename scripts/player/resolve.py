#!/usr/bin/env python3
"""
weeb-cli ile bir bölümün doğrudan video adreslerini çözer ve siteye geri gönderir.

GitHub Actions içinde çalışır (bkz. .github/workflows/player-resolve.yml). Site tarafı önbellekte
taze kaynak bulamayınca workflow'u tetikler; bu betik sağlayıcıları sırayla dener, imzalı m3u8/mp4
adreslerini toplar ve `/api/player/bridge-callback` uç noktasına HMAC imzasıyla gönderir.

Girdi (ortam değişkenleri): ANIME_ID, EPISODE, TITLES (JSON dizi), CALLBACK_URL, PLAYER_SECRET.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import hashlib
import hmac
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

# Yalnızca Türkçe altyazılı kaynaklar: yabancı sağlayıcılar (aniworld/docchi/allanime) hiç denenmez.
PROVIDERS = ["animecix", "turkanime", "weeb"]
# Kaynak etiketi bu işaretlerden birini taşıyorsa Türkçe değildir.
FOREIGN_MARKERS = ("eng", "ger", "deu", "pol", "spa", "esp", "fre", "fra", "ita", "rus", "jap", "ara", "hin")
TURKISH_MARKERS = ("tur", "türk", "trsub", "trdub", "altyazı")
SEASONS = (1, 2)
MAX_SOURCES = 4
SEARCH_TIMEOUT = 60
STREAM_TIMEOUT = 90
# Tüm çözümleme için üst sınır: oynatıcı çok beklemesin.
TOTAL_BUDGET_SECONDS = 150
MAX_TITLES = 2
MATCH_THRESHOLD = 0.45
# İmza süresi okunamazsa bu kadar güvenilir sayılır.
DEFAULT_TTL_SECONDS = 2 * 3600
PROBE_TIMEOUT = 12
DEADLINE = time.monotonic() + TOTAL_BUDGET_SECONDS
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
EXPIRY_MARGIN_SECONDS = 600


def log(message: str) -> None:
    print(f"[resolve] {message}", flush=True)


def cli_path() -> str | None:
    """`weeb-cli` kurulumu PATH'te olmayabilir (pip --user, farklı sanal ortam)."""
    found = shutil.which("weeb-cli")
    if found:
        return found
    sibling = os.path.join(os.path.dirname(sys.executable), "weeb-cli")
    return sibling if os.path.exists(sibling) else None


def cli_json(*args: str, timeout: int) -> list | dict | None:
    executable = cli_path()
    if executable is None:
        log("weeb-cli bulunamadı: `pip install weeb-cli` çalıştırıldı mı?")
        return None
    try:
        result = subprocess.run(
            [executable, "api", *args],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        log(f"zaman aşımı: {' '.join(args)}")
        return None
    if result.returncode != 0:
        log(f"hata ({result.returncode}): {' '.join(args)} — {result.stderr.strip()[:200]}")
        return None
    payload = result.stdout.strip()
    if not payload.startswith(("[", "{")):
        log(f"beklenmeyen çıktı: {payload[:120]}")
        return None
    try:
        return json.loads(payload)
    except json.JSONDecodeError:
        log(f"JSON çözülemedi: {payload[:120]}")
        return None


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


def pick_best(results: list, titles: list[str]) -> dict | None:
    best, best_score = None, 0.0
    for item in results:
        if not isinstance(item, dict):
            continue
        title = item.get("title")
        if not isinstance(title, str):
            continue
        score = max(title_score(candidate, title) for candidate in titles)
        if score > best_score:
            best, best_score = item, score
    return best if best_score >= MATCH_THRESHOLD else None


def is_direct(url: str) -> bool:
    path = urllib.parse.urlparse(url).path.lower()
    return path.endswith((".m3u8", ".mp4"))


def stream_type(url: str) -> str:
    return "hls" if ".m3u8" in urllib.parse.urlparse(url).path.lower() else "file"


def is_turkish(source: dict) -> bool:
    """Kaynak Türkçe mi? Etikette EngSub/GerDub gibi yabancı işaret varsa elenir."""
    label = f"{source.get('quality') or ''} {source.get('server') or ''}".lower()
    if any(marker in label for marker in TURKISH_MARKERS):
        return True
    return not any(marker in label for marker in FOREIGN_MARKERS)


def expiry_from_url(url: str) -> int:
    """İmzalı adresin ömrünü (saniye) çıkarır: `e` süre ya da bitiş damgası olabilir."""
    query = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    try:
        e_value = float(query.get("e", ["0"])[0] or 0)
        s_value = float(query.get("s", ["0"])[0] or 0)
    except ValueError:
        return DEFAULT_TTL_SECONDS

    ttl = DEFAULT_TTL_SECONDS
    if 0 < e_value < 86_400:  # süre (saniye)
        ttl = e_value
    elif e_value > 1_000_000_000:  # bitiş damgası
        ttl = e_value - time.time()
    elif s_value > 1_000_000_000 and 0 < e_value < 86_400:
        ttl = s_value + e_value - time.time()
    return int(max(300, min(12 * 3600, ttl)))


def probe(source: dict) -> bool:
    """Adres gerçekten oynatılabilir mi? Ölü CDN'ler (ör. 403 dönen VOE) listeye girmesin."""
    headers = {"user-agent": USER_AGENT, "accept": "*/*"}
    if source["type"] == "file":
        headers["range"] = "bytes=0-1023"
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
    """Yanıt veren kaynaklar öne alınır; hiçbiri yanıt vermezse liste korunur."""
    if not sources:
        return sources
    with ThreadPoolExecutor(max_workers=min(4, len(sources))) as pool:
        healthy = list(pool.map(probe, sources))
    for source, ok in zip(sources, healthy):
        log(f"  yoklama: {source.get('server') or '?'} -> {'yanıt verdi' if ok else 'yanıt yok'}")
    ranked = [source for source, ok in zip(sources, healthy) if ok] + [
        source for source, ok in zip(sources, healthy) if not ok
    ]
    return ranked


def collect_sources(provider: str, anime_id: str, episode: int) -> list[dict]:
    for season in SEASONS:
        if time.monotonic() > DEADLINE:
            log("süre doldu")
            return []
        payload = cli_json("streams", anime_id, "-e", str(episode), "-s", str(season), "-p", provider, timeout=STREAM_TIMEOUT)
        if not isinstance(payload, list):
            continue
        sources: list[dict] = []
        for item in payload:
            if not isinstance(item, dict):
                continue
            url = item.get("url")
            if not isinstance(url, str) or not url.startswith("http") or not is_direct(url):
                continue
            sources.append(
                {
                    "url": url,
                    "type": stream_type(url),
                    "server": item.get("server") if isinstance(item.get("server"), str) else None,
                    "quality": item.get("quality") if isinstance(item.get("quality"), str) else None,
                }
            )
        sources = [source for source in sources if is_turkish(source)]
        if sources:
            return rank_sources(sources[:MAX_SOURCES])
    return []


def resolve() -> dict | None:
    anime_id = os.environ["ANIME_ID"].strip()
    episode = int(os.environ["EPISODE"])
    titles = [title for title in json.loads(os.environ["TITLES"]) if isinstance(title, str) and title.strip()][:MAX_TITLES]

    for provider in PROVIDERS:
        for title in titles:
            if time.monotonic() > DEADLINE:
                log("süre doldu")
                return None
            results = cli_json("search", title, "-p", provider, timeout=SEARCH_TIMEOUT)
            if not isinstance(results, list) or not results:
                continue
            best = pick_best(results, titles)
            if not best or not isinstance(best.get("id"), str):
                continue
            log(f"{provider}: '{title}' → {best.get('title')} ({best['id']})")
            sources = collect_sources(provider, best["id"], episode)
            if sources:
                ttl = min(expiry_from_url(source["url"]) for source in sources)
                expires_at = int(time.time() + max(300, ttl - EXPIRY_MARGIN_SECONDS))
                log(f"{provider}: {len(sources)} Türkçe kaynak, ömür {ttl}s")
                return {
                    "animeId": int(anime_id),
                    "episode": episode,
                    "provider": provider,
                    "sources": sources,
                    "expiresAt": expires_at,
                }
    return None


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
        # Siteye kısa ömürlü "kaynak yok" işareti bırakılır: oynatıcı 3 dakika boşuna beklemesin.
        post({"animeId": int(anime_id), "episode": int(episode), "provider": "none", "sources": [], "error": "no_source"})
        return 1

    status = post(payload)
    log(f"siteye gönderildi (http {status})")
    return 0 if status < 400 else 1


def notify_failure() -> int:
    """Workflow herhangi bir adımda düşerse siteye "kaynak yok" işareti bırakır.

    Böylece oynatıcı dakikalarca beklemez, kullanıcı hemen hata görür.
    """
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
