#!/usr/bin/env python3
"""
weeb-cli ile bir bölümün Türkçe video adreslerini çözer ve siteye geri gönderir.

GitHub Actions içinde çalışır (bkz. .github/workflows/player-resolve.yml). Site önbellekte
taze akış bulamayınca workflow'u tetikler; bu betik weeb-cli'nin yerel RESTful HTTP
API'sini başlatır, Türkçe sağlayıcılarda (animecix, turkanime, weeb) arar ve çözülen
doğrudan m3u8/mp4 adreslerini HMAC imzasıyla `/api/player/bridge-callback` uç noktasına
gönderir.

weeb-cli: https://github.com/ewgsta/weeb-cli (GPL-3.0) - ayrı süreç, kod gömülmüyor.

Girdi (ortam değişkenleri): ANIME_ID, EPISODE, TITLES (JSON dizi), CALLBACK_URL, PLAYER_SECRET.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import hmac
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

# `weeb` başta: animecix ve turkanime 14 Aralık 2026 itibarıyla sonuç döndürmüyordu.
DEFAULT_PROVIDER_PRIORITY = [
    "weeb",
    "animecix",
    "turkanime",
]

API_HOST = os.environ.get("WEEBCLI_HOST", "127.0.0.1")
API_PORT = int(os.environ.get("WEEBCLI_PORT", "7045"))
API_BASE = f"http://{API_HOST}:{API_PORT}"

MAX_SOURCES = 8
MAX_TITLES = 2
MAX_CANDIDATES = 8
MAX_STORED_MATCHES = 6
MIN_DURATION_SECONDS = 90
MIN_FILE_BYTES = 3_000_000
MATCH_THRESHOLD = 0.45
SEARCH_TIMEOUT = 90
DETAIL_TIMEOUT = 60
SOURCES_TIMEOUT = 150
PROBE_TIMEOUT = 10
API_BOOT_TIMEOUT = 90
TOTAL_BUDGET_SECONDS = 240
DEFAULT_TTL_SECONDS = 2 * 3600
EXPIRY_MARGIN_SECONDS = 300

DEADLINE = time.monotonic() + TOTAL_BUDGET_SECONDS

TIMINGS: dict[str, int] = {}
COLD = True
STATS: list[dict] = []
ANIME_MATCHES: list[dict] = []
KEEP_ALIVE = (
    os.environ.get("WEEBCLI_KEEPALIVE", "").strip() == "1"
    or os.environ.get("MIGURDEX_KEEPALIVE", "").strip() == "1"
)
_SHARED_API = None

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
FOREIGN_MARKERS = ("eng", "ger", "deu", "pol", "spa", "esp", "fre", "fra", "ita", "rus", "jap", "ara", "hin")
TURKISH_MARKERS = ("tur", "türk", "trsub", "trdub", "altyazı")


def log(message: str) -> None:
    print(f"[resolve] {message}", flush=True)


def _string_list(name: str) -> list[str]:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return []
    try:
        value = json.loads(raw)
    except json.JSONDecodeError:
        return []
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, str) and item]


def provider_priority() -> list[str]:
    custom = _string_list("PRIORITY")
    if custom:
        return custom
    return list(DEFAULT_PROVIDER_PRIORITY)


def provider_skip() -> set[str]:
    return set(_string_list("SKIP"))


def weebcli_binary() -> str:
    env = os.environ.get("WEEBCLI_BIN", "").strip()
    if env:
        return env
    found = shutil.which("weeb-cli")
    if found:
        return found
    return "weeb-cli"


class Api:
    def __init__(self) -> None:
        self.process = None

    def start(self) -> None:
        env = os.environ.copy()
        env["RESTFUL_PORT"] = str(API_PORT)
        env["RESTFUL_HOST"] = API_HOST
        env["RESTFUL_CORS"] = "true"
        log_file = Path(tempfile.gettempdir()) / "weebcli-api.log"
        handle = log_file.open("wb")
        self.process = subprocess.Popen(
            [weebcli_binary(), "serve", "restful"],
            env=env,
            stdout=handle,
            stderr=subprocess.STDOUT,
        )
        deadline = time.monotonic() + API_BOOT_TIMEOUT
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                raise RuntimeError(f"weeb-cli API kapandı (log: {log_file})")
            try:
                health = self.get("/health", timeout=5)
            except Exception:
                time.sleep(1.5)
                continue
            if isinstance(health, dict) and health.get("status") == "ok":
                log(f"API hazır: {health.get('providers')} sağlayıcı")
                return
            time.sleep(1.5)
        raise RuntimeError("weeb-cli API zamanında açılmadı")

    def stop(self) -> None:
        if self.process and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                self.process.kill()

    @staticmethod
    def get(path: str, timeout: int):
        request = urllib.request.Request(f"{API_BASE}{path}", headers={"accept": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "replace")[:200]
            log(f"HTTP {error.code} {path}: {detail}")
            return None
        except Exception as error:
            log(f"istek hatası {path}: {error!r}")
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


def is_turkish(source: dict) -> bool:
    label = f"{source.get('quality') or ''} {source.get('server') or ''} {source.get('group') or ''}".lower()
    if any(marker in label for marker in TURKISH_MARKERS):
        return True
    return not any(marker in label for marker in FOREIGN_MARKERS)


def resolution(quality: str | None) -> int:
    match = re.search(r"(\d{3,4})p", quality or "")
    if match:
        return int(match.group(1))
    return 0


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
    referer = (source.get("headers") or {}).get("Referer")
    if source["type"] == "hls":
        duration = hls_duration(source["url"], referer)
        if duration is None:
            return True
        return duration >= MIN_DURATION_SECONDS
    size = mp4_size(source["url"], referer)
    if size is None:
        return True
    return size >= MIN_FILE_BYTES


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


def stored_matches() -> list[dict]:
    raw = os.environ.get("MATCHES", "").strip()
    if not raw:
        return []
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        log("MATCHES çözümlenemedi; başlıkla arama yapılacak")
        return []
    if not isinstance(payload, list):
        return []

    matches: list[dict] = []
    for item in payload[:MAX_STORED_MATCHES]:
        if not isinstance(item, dict):
            continue
        provider = item.get("provider")
        anime_id = item.get("animeId")
        if not isinstance(provider, str) or not provider or not isinstance(anime_id, str) or not anime_id:
            continue
        episode_id = item.get("episodeId")
        page_url = item.get("pageUrl")
        title = item.get("title")
        score = item.get("score")
        order = provider_priority()
        skip = provider_skip()
        if provider in skip:
            continue
        matches.append(
            {
                "provider": provider,
                "id": anime_id,
                "title": title if isinstance(title, str) else None,
                "score": float(score) if isinstance(score, (int, float)) else 0.0,
                "priority": order.index(provider) if provider in order else len(order),
                "episodeId": episode_id if isinstance(episode_id, str) and episode_id else None,
                "url": page_url if isinstance(page_url, str) and page_url.startswith("http") else None,
            }
        )
    return matches


def search_titles(titles: list[str]) -> list[dict]:
    candidates: dict[tuple[str, str], dict] = {}
    order = provider_priority()
    skip = provider_skip()
    providers = [p for p in order if p not in skip]
    if not providers:
        providers = [p for p in DEFAULT_PROVIDER_PRIORITY if p not in skip]

    for provider in providers:
        for title in titles:
            if time.monotonic() > DEADLINE:
                break
            query = urllib.parse.quote(title)
            try:
                payload = Api.get(f"/api/search?query={query}&provider={urllib.parse.quote(provider)}", timeout=SEARCH_TIMEOUT)
            except Exception as error:
                log(f"arama hatası ({provider}/{title}): {error!r}")
                continue
            if not isinstance(payload, list):
                continue
            for item in payload:
                if not isinstance(item, dict):
                    continue
                anime_id = item.get("id")
                if not isinstance(anime_id, str) or not anime_id:
                    continue
                candidate_title = item.get("title")
                if not isinstance(candidate_title, str):
                    continue
                score = max(title_score(c, candidate_title) for c in titles)
                if score < MATCH_THRESHOLD:
                    continue
                key = (provider, anime_id)
                previous = candidates.get(key)
                if previous is None or previous["score"] < score:
                    priority = order.index(provider) if provider in order else len(order)
                    candidates[key] = {
                        "provider": provider,
                        "id": anime_id,
                        "title": candidate_title,
                        "score": score,
                        "priority": priority,
                        "url": None,
                        "episodeId": None,
                    }
    ordered = sorted(candidates.values(), key=lambda c: (-c["score"], c["priority"]))
    return ordered[:MAX_CANDIDATES]


def playable_sources(provider: str, anime_id: str, episode_number: int):
    eps_payload = Api.get(
        f"/api/episodes?anime_id={urllib.parse.quote(anime_id, safe='')}&provider={urllib.parse.quote(provider)}",
        timeout=DETAIL_TIMEOUT,
    )
    if not isinstance(eps_payload, list):
        return [], None
    targets = [e for e in eps_payload if isinstance(e, dict) and e.get("number") == episode_number]
    if not targets:
        log(f"{provider}: {episode_number}. bölüm bulunamadı")
        return [], None
    targets.sort(key=lambda e: e.get("season") or 1)
    ep = targets[0]
    episode_id = ep.get("id")
    season = ep.get("season") or 1
    ep_id_str = str(episode_id) if episode_id is not None else None

    streams_payload = Api.get(
        f"/api/streams?anime_id={urllib.parse.quote(anime_id, safe='')}&season={season}&episode={episode_number}&provider={urllib.parse.quote(provider)}",
        timeout=SOURCES_TIMEOUT,
    )
    if not isinstance(streams_payload, list):
        return [], ep_id_str

    resolved: list[dict] = []
    for item in streams_payload:
        if not isinstance(item, dict):
            continue
        url = item.get("url")
        if not isinstance(url, str) or not url.startswith("https://"):
            continue
        kind = "hls" if ".m3u8" in urllib.parse.urlparse(url).path.lower() else "file"
        headers = item.get("headers") if isinstance(item.get("headers"), dict) else {}
        referer = headers.get("Referer") if isinstance(headers.get("Referer"), str) else None
        resolved.append(
            {
                "url": url,
                "type": kind,
                "server": item.get("server") if isinstance(item.get("server"), str) else None,
                "quality": item.get("quality") if isinstance(item.get("quality"), str) else None,
                "group": None,
                "headers": {"Referer": referer} if referer else (headers or None),
            }
        )
    resolved = [source for source in resolved if is_turkish(source)]
    resolved.sort(key=lambda source: (resolution(source.get("quality")), source["type"] == "hls"), reverse=True)
    return resolved, ep_id_str


def sources_of(candidate: dict, episode: int):
    found, episode_id = playable_sources(candidate["provider"], candidate["id"], episode)
    return found, episode_id


def collect(candidates: list[dict], episode: int):
    collected: dict[str, dict] = {}
    used: list[dict] = []

    def take(candidate: dict, found: list[dict], episode_id: str | None) -> None:
        added = 0
        for source in found:
            if len(collected) >= MAX_SOURCES:
                break
            if source["url"] in collected:
                continue
            if not looks_real(source):
                log(f"  elendi (silinmiş/yer tutucu): {source.get('server')} {source.get('quality')}")
                continue
            collected[source["url"]] = source
            added += 1
        if not added:
            log(f"{candidate['provider']}: yeni kaynak yok")
            return
        if candidate["provider"] not in {item["provider"] for item in used}:
            used.append({**candidate, "episodeId": episode_id})
        log(f"{candidate['provider']}: {added} kaynak eklendi (toplam {len(collected)})")

    def work(candidate: dict):
        if time.monotonic() > DEADLINE:
            return candidate, [], None
        started = time.monotonic()
        found, episode_id = sources_of(candidate, episode)
        STATS.append(
            {
                "provider": candidate["provider"],
                "ok": len(found) > 0,
                "ms": int((time.monotonic() - started) * 1000),
            }
        )
        return candidate, found, episode_id

    with ThreadPoolExecutor(max_workers=min(6, len(candidates))) as pool:
        futures = [pool.submit(work, candidate) for candidate in candidates]
        for future in as_completed(futures):
            take(*future.result())
            if len(collected) >= MAX_SOURCES and len({item["provider"] for item in used}) >= 2:
                for pending in futures:
                    pending.cancel()
                break
    return list(collected.values()), used


def match_record(candidate: dict) -> dict:
    return {
        "provider": candidate["provider"],
        "animeId": candidate["id"],
        "episodeId": candidate.get("episodeId"),
        "pageUrl": candidate.get("url"),
        "title": candidate.get("title"),
        "score": round(float(candidate.get("score") or 0.0), 3),
    }


def shared_api():
    global _SHARED_API
    if _SHARED_API is None:
        _SHARED_API = Api()
        _SHARED_API.start()
    return _SHARED_API


def resolve() -> dict | None:
    global COLD
    started = time.monotonic()
    anime_id = int(os.environ["ANIME_ID"])
    episode = int(os.environ["EPISODE"])
    titles = [title for title in json.loads(os.environ["TITLES"]) if isinstance(title, str) and title.strip()][:MAX_TITLES]
    if not titles:
        return None

    stored = stored_matches()
    COLD = not stored
    log("L2 kaydı var: arama atlanıyor" if stored else "L2 kaydı yok: başlıkla arama yapılacak")

    phase = time.monotonic()
    api = shared_api() if KEEP_ALIVE else Api()
    if not KEEP_ALIVE:
        api.start()
    TIMINGS["bootMs"] = int((time.monotonic() - phase) * 1000)
    try:
        phase = time.monotonic()
        candidates = search_titles(titles) if not stored else stored
        TIMINGS["searchMs"] = int((time.monotonic() - phase) * 1000)
        if not candidates:
            log("hiçbir sağlayıcıda başlık eşleşmedi")
            return None
        log("adaylar: " + ", ".join(f"{c['provider']}/{c['title']} ({c['score']:.2f})" for c in candidates))
        ANIME_MATCHES[:] = [match_record(item) for item in candidates[:MAX_CANDIDATES]]

        phase = time.monotonic()
        sources, used = collect(candidates, episode)
        TIMINGS["sourcesMs"] = int((time.monotonic() - phase) * 1000)
        if not sources:
            return None

        phase = time.monotonic()
        sources = rank_sources(sources)
        TIMINGS["probeMs"] = int((time.monotonic() - phase) * 1000)

        ttl = min(expiry_from_url(source["url"]) for source in sources)
        expires_at = int(time.time() + max(300, ttl - EXPIRY_MARGIN_SECONDS))
        provider = "+".join(item["provider"] for item in used)[:40]
        TIMINGS["totalMs"] = int((time.monotonic() - started) * 1000)
        log(f"{provider}: {len(sources)} Türkçe kaynak, ömür {ttl}s, süre {TIMINGS['totalMs']}ms")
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
            "matches": [match_record(item) for item in used],
            "animeMatches": ANIME_MATCHES,
            "providerStats": STATS,
            "timings": TIMINGS,
            "cold": COLD,
            "expiresAt": expires_at,
        }
    finally:
        if not KEEP_ALIVE:
            api.stop()


def expiry_from_url(url: str) -> int:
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


def callback_url() -> str:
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
        location = error.headers.get("location") if error.headers else None
        if error.code in (301, 302, 307, 308) and location and hops < 2:
            log(f"yönlendirme ({error.code}) → {location}")
            return post(payload, urllib.parse.urljoin(target, location), hops + 1)
        detail = error.read().decode("utf-8", "replace")[:200]
        log(f"siteye gönderilemedi (http {error.code}): {detail}")
        if error.code == 403:
            log("PLAYER_SECRET iki tarafta farklı: Vercel ortam değişkeni ile depo gizli anahtarı aynı olmalı.")
        return error.code
    except Exception as error:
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
    except Exception as error:
        log(f"çözümleme hatası: {error!r}")
        payload = None

    if payload is None:
        log("hiçbir sağlayıcıdan doğrudan adres alınamadı")
        post(
            {
                "animeId": int(anime_id),
                "episode": int(episode),
                "provider": "none",
                "sources": [],
                "error": "no_source",
                "timings": TIMINGS,
                "cold": COLD,
                "animeMatches": ANIME_MATCHES,
                "providerStats": STATS,
            }
        )
        return 1

    status = post(payload)
    log(f"siteye gönderildi (http {status})")
    return 0 if status < 400 else 1


def notify_failure() -> int:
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
    return 0 if status < 400 else 1


if __name__ == "__main__":
    if "--notify-failure" in sys.argv:
        sys.exit(notify_failure())
    sys.exit(main())
