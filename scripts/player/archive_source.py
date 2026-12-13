"""Internet Archive yedek kaynağı.

Anahtarsız iki uç nokta kullanır:

  1. `advancedsearch.php` — başlıkla öğe arar (film/dizi).
  2. `metadata/<identifier>` — öğenin dosya listesini verir.

Dosya adlarından bölüm numarası çıkarılır ve doğrudan oynatılabilir MP4 (veya
WebM/OGV) adresi üretilir: `https://archive.org/download/<id>/<dosya>`.

Sınırlar (bilerek kabul edilir):

  * Arşivde Türkçe altyazı yoktur; altyazı ayrı bir katmandan gelmeli.
  * İçerik kullanıcı yüklemesidir: her başlıkta bulunmaz, kalitesi değişkendir.
  * Bir öğe bütün sezonu tek dosyada tutuyorsa bölüm ayrılamaz; bu öğe atlanır.

Bu yüzden yedek kaynak olarak kullanılır: ana sağlayıcılardan sonuç gelmezse
devreye girer.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

USER_AGENT = "SerialAnime-archive-source/1.0 (+https://serialanime.us.ci)"
SEARCH_URL = "https://archive.org/advancedsearch.php"
METADATA_URL = "https://archive.org/metadata/"
DOWNLOAD_URL = "https://archive.org/download/"
DETAILS_URL = "https://archive.org/details/"

# Oynatıcının doğrudan açabildiği biçimler: tarayıcı MKV/QuickTime açamaz, bu yüzden elenir.
PLAYABLE_FORMATS = ("mpeg4", "h.264", "h264", "512kb mpeg4", "webm", "ogg video")
PLAYABLE_EXTENSIONS = (".mp4", ".m4v", ".webm", ".ogv")

EPISODE_PATTERNS = (
    re.compile(r"s\d{1,2}\s*[._ ]?e(\d{1,4})\b", re.IGNORECASE),
    re.compile(r"\bepisode\s*[-_. ]?(\d{1,4})\b", re.IGNORECASE),
    re.compile(r"\bb[oö]l[uü]m\s*[-_. ]?(\d{1,4})\b", re.IGNORECASE),
    re.compile(r"\be(\d{1,4})\b", re.IGNORECASE),
    re.compile(r"\b(\d{1,4})\s*[-.]\s*(?:b[oö]l[uü]m|episode|bolum|b|e)\b", re.IGNORECASE),
    # İspanyolca yüklemelerde yaygın: "Naruto Cap 2".
    re.compile(r"\bcap(?:[ií]tulo)?\s*[-_. ]?(\d{1,4})\b", re.IGNORECASE),
    re.compile(r"\s[-_.]\s*(\d{1,4})(?:\s|$|[\[(])"),
)


def log(message: str) -> None:
    print(f"[archive] {message}", file=sys.stderr, flush=True)


def _get_json(url: str, timeout: float) -> dict:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def _fold(value: str) -> str:
    """Türkçe karakterleri de sadeleştirip karşılaştırılabilir hâle getirir."""
    text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


# Yükleme adlarında geçen, içerikle ilgisi olmayan sözcükler.
NOISE_WORDS = {
    "the", "and", "ep", "episode", "episodes", "bolum", "bölüm", "cap", "capitulo", "chapter",
    "sub", "subs", "subtitle", "subtitled", "subtitles", "subtitulado", "subtitulada", "espanol",
    "español", "latino", "castellano", "indo", "indonesia", "indonesian", "english", "eng", "jap",
    "japanese", "dub", "dubbed", "dual", "audio", "multi", "complete", "completo", "completa",
    "full", "season", "temporada", "bd", "br", "brrip", "bluray", "blu", "ray", "web", "webrip",
    "webdl", "hdtv", "dvd", "dvdrip", "remux", "x264", "x265", "h264", "h265", "hevc", "av1",
    "aac", "opus", "mp4", "mkv", "avi", "hd", "fhd", "uhd", "sd", "quality", "anime", "pahe",
    "movie", "film", "ova", "special", "uncensored", "censored", "hardsub", "softsub", "vostfr",
}


def _meaningful(value: str) -> list[str]:
    """Anlamlı sözcükler: gürültü, sayı ve kalite kodu elenir."""
    words = []
    for word in _fold(value).split():
        if len(word) < 2 or word in NOISE_WORDS:
            continue
        if re.fullmatch(r"(?:s\d{1,2}|e\d{1,4}|\d{1,4}p?|\d{3,4})", word):
            continue
        words.append(word)
    return words


def match_score(title: str, candidate: str) -> float:
    """Başlık eşleşmesi 0..1.

    Aranan ad **bitişik** geçmeli ("Naruto", "Boruto Naruto Next"de geçse de aradaki
    fazla sözcükler puanı düşürür). Amaç, yanlış animeyi göstermemek: eksik kaynak
    yanlış kaynaktan iyidir.
    """
    wanted = _meaningful(title)
    if not wanted:
        return 0.0
    folded = " ".join(_fold(candidate).split())
    phrase = " ".join(_fold(title).split())
    if phrase not in folded:
        return 0.0
    found = _meaningful(candidate)
    if not found:
        return 0.0
    wanted_set = set(wanted)
    unknown = {word for word in found if word not in wanted_set}
    if len(unknown) > 1:
        return 0.0
    # Tam ad geçiyorsa 1.0; fazladan tek sözcük varsa 0.8.
    return 1.0 if not unknown else 0.8


def _episode_from_name(value: str) -> int | None:
    for pattern in EPISODE_PATTERNS:
        match = pattern.search(value)
        if match:
            number = int(match.group(1))
            if 0 < number <= 5000:
                return number
    return None


def _playable(file: dict) -> bool:
    fmt = (file.get("format") or "").lower()
    name = (file.get("name") or "").lower()
    if not name.endswith(PLAYABLE_EXTENSIONS):
        return False
    return any(key in fmt for key in PLAYABLE_FORMATS)


def _url(identifier: str, name: str) -> str:
    return f"{DOWNLOAD_URL}{identifier}/{urllib.parse.quote(name)}"


def search_items(title: str, rows: int = 40, popular: bool = False, timeout: float = 20.0) -> list[dict]:
    """Başlıkla arşiv öğelerini arar.

    `popular=False` → arşivin kendi ilgi sırası (bölüm yüklemeleri burada çıkar).
    `popular=True` → en çok indirilenler önce (düzgün kopyalar burada çıkar).
    İki sıra birlikte kullanılır; tek sıra yetmiyor.
    """
    slug = re.sub(r"[^a-z0-9]+", " ", _fold(title)).strip()
    query = f'(title:("{title}") OR identifier:("{slug}")) AND mediatype:movies'
    fields: dict[str, object] = {
        "q": query,
        "fl[]": ["identifier", "title", "language", "downloads"],
        "rows": str(rows),
        "page": "1",
        "output": "json",
    }
    if popular:
        fields["sort[]"] = "downloads desc"
    params = urllib.parse.urlencode(fields, doseq=True)
    payload = _get_json(f"{SEARCH_URL}?{params}", timeout)
    docs = payload.get("response", {}).get("docs", [])
    items = []
    for doc in docs:
        identifier = doc.get("identifier")
        if not isinstance(identifier, str) or not identifier:
            continue
        name = doc.get("title") if isinstance(doc.get("title"), str) else identifier
        # Başlık eşleşmesi zayıfsa kimlik eşleşmesi kullanılır.
        score = max(
            match_score(title, name),
            match_score(title, identifier.replace("-", " ").replace("_", " ")),
        )
        if score <= 0:
            continue
        items.append(
            {
                "identifier": identifier,
                "title": name,
                "language": doc.get("language"),
                "downloads": int(doc.get("downloads") or 0),
                "score": score,
            }
        )
    # Arşiv zaten "en çok indirilen" sırasıyla döndürür: o sıra korunur.
    return items


def episodes(identifier: str, timeout: float = 20.0) -> dict[int, dict]:
    """Öğenin bölüm numarası → dosya eşlemesi. Tek dosyalık sezonlar boş döner."""
    payload = _get_json(f"{METADATA_URL}{identifier}", timeout)
    metadata = payload.get("metadata", {})
    item_title = metadata.get("title") if isinstance(metadata.get("title"), str) else identifier
    found: dict[int, dict] = {}

    for file in payload.get("files", []):
        if not _playable(file):
            continue
        name = file.get("name") or ""
        # Bölüm numarası önce dosya adında, yoksa öğe başlığında aranır.
        number = _episode_from_name(name) or _episode_from_name(item_title)
        if number is None:
            continue
        size = int(file.get("size") or 0)
        length = float(file.get("length") or 0)
        if size < 3_000_000 or length < 90:
            continue
        candidate = {
            "episode": number,
            "url": _url(identifier, name),
            "name": name,
            "size": size,
            "length": length,
            "identifier": identifier,
            "itemTitle": item_title,
        }
        # Aynı bölüm iki kez bulunursa büyük dosya (daha yüksek kalite) kalır.
        current = found.get(number)
        if current is None or size > current["size"]:
            found[number] = candidate
    return found


def probe(url: str, timeout: float = 10.0) -> dict:
    """Adres oynatılabilir mi: aralık isteğiyle ilk 1 KB alınır."""
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Range": "bytes=0-1023"},
        method="GET",
    )
    started = time.monotonic()
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read(1024)
            return {
                "ok": response.status in (200, 206) and len(body) > 0,
                "status": response.status,
                "type": response.headers.get("content-type"),
                "ms": int((time.monotonic() - started) * 1000),
            }
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        return {"ok": False, "status": 0, "type": None, "ms": int((time.monotonic() - started) * 1000), "error": str(error)}


def _quality(file: dict) -> str | None:
    """Yükseklik bilinmiyor; bit hızı dosya boyu ve süreden hesaplanır."""
    length = file.get("length") or 0
    if length <= 0:
        return None
    mbps = file["size"] * 8 / length / 1_000_000
    if mbps < 0.2:
        return None
    return f"~{round(mbps)} Mbps"


def resolve(titles: list[str], episode: int, limit_items: int = 12) -> dict:
    """Bir bölüm için arşiv kaynaklarını çözer.

    Dönen `sources` alanı köprünün beklediği biçimdedir: url, type, server, quality, referer.
    """
    started = time.monotonic()
    timings: dict[str, int] = {}
    matches: list[dict] = []
    sources: list[dict] = []

    search_started = time.monotonic()
    candidates: list[dict] = []
    for title in titles[:2]:
        # İlgi sırası bölüm yüklemelerini, indirme sırası düzgün kopyaları öne çıkarır.
        candidates.extend(search_items(title)[: limit_items // 2])
        candidates.extend(search_items(title, popular=True)[: limit_items // 2])
    # Aynı öğe birden çok sorguda çıkabilir; ilk görülen (daha ilgili) kalır.
    seen: set[str] = set()
    candidates = [item for item in candidates if not (item["identifier"] in seen or seen.add(item["identifier"]))][:limit_items]
    timings["searchMs"] = int((time.monotonic() - search_started) * 1000)
    if not candidates:
        timings["totalMs"] = int((time.monotonic() - started) * 1000)
        return {"provider": "Archive", "sources": [], "matches": [], "timings": timings, "turkishSubtitles": False, "subtitles": []}

    # Metadata çağrıları paralel: her biri ayrı öğe, aralarında bağımlılık yok.
    metadata_started = time.monotonic()
    found_items: list[tuple[dict, dict]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [(item, pool.submit(episodes, item["identifier"])) for item in candidates]
        for item, future in futures:
            try:
                found = future.result()
            except (urllib.error.URLError, TimeoutError, OSError) as error:
                log(f"metadata hatası ({item['identifier']}): {error}")
                continue
            if episode in found:
                found_items.append((item, found[episode]))
    timings["metaMs"] = int((time.monotonic() - metadata_started) * 1000)

    # Önce tam ad eşleşmesi, sonra popülerlik: yanlış seri göstermektense boş kalsın.
    found_items.sort(key=lambda pair: (pair[0]["score"], pair[0].get("downloads", 0)), reverse=True)

    for item, file in found_items[:4]:
        matches.append(
            {
                "provider": "Archive",
                "id": item["identifier"],
                "pageUrl": f"{DETAILS_URL}{item['identifier']}",
                "title": file["itemTitle"],
                "score": round(item["score"], 3),
                "episode": episode,
            }
        )

    # En iyi eşleşen öğeden başlayarak adresleri doğrula; iki sağlam kaynak yeter.
    probe_started = time.monotonic()
    for _item, file in found_items:
        check = probe(file["url"])
        if not check["ok"]:
            log(f"oynatılamıyor: {file['identifier']} ({check})")
            continue
        sources.append(
            {
                "url": file["url"],
                "type": "file",
                "server": "Internet Archive",
                "quality": _quality(file),
                "referer": None,
            }
        )
        if len(sources) >= 2:
            break
    timings["probeMs"] = int((time.monotonic() - probe_started) * 1000)
    timings["totalMs"] = int((time.monotonic() - started) * 1000)

    return {
        "provider": "Archive",
        "sources": sources,
        "matches": matches,
        "timings": timings,
        # Arşivde Türkçe altyazı yok: altyazı ayrı katmandan gelmeli.
        "turkishSubtitles": False,
        "subtitles": [],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Internet Archive yedek kaynağı")
    parser.add_argument("--title", action="append", required=True, help="Başlık adayı (birden çok kez verilebilir)")
    parser.add_argument("--episode", type=int, required=True)
    parser.add_argument("--json", action="store_true", help="Yalnızca JSON yazdır")
    args = parser.parse_args()

    result = resolve(args.title, args.episode)
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        stages = " · ".join(f"{name}={value}ms" for name, value in result["timings"].items())
        print(f"Sağlayıcı: {result['provider']} · {stages}")
        for source in result["sources"]:
            print(f"  {source['server']} · {source['quality'] or 'kalite bilinmiyor'} · {source['url']}")
        for match in result["matches"]:
            print(f"  sayfa: {match['pageUrl']} · eşleşme={match['score']}")
        if not result["sources"]:
            print("  kaynak yok")
        print(f"  Türkçe altyazı: {'var' if result['turkishSubtitles'] else 'yok'}")
    return 0 if result["sources"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
