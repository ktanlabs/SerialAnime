#!/usr/bin/env python3
"""
Ön ısıtma (Faz 6): popüler animelerin sıradaki bölümlerini önceden çözer.

GitHub Actions'ta zamanlanmış olarak çalışır (bkz. .github/workflows/player-prewarm.yml).
Siteye imzalı istekle "hangi bölümler ısıtılsın" diye sorar, her bölümü oynatıcının kullandığı
çözücüyle (resolve.py) çözer ve sonucu `/api/player/bridge-callback`'e yazar.

Migurdex API süreci bir kez açılır (MIGURDEX_KEEPALIVE=1); her bölüm için yeniden açılmaz.

Ortam değişkenleri: PREWARM_URL, CALLBACK_URL, PLAYER_SECRET.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import resolve as R  # noqa: E402  (aynı klasördeki çözücü)

# Bölüm başına üst sınır: zamanlanmış iş uzamasın.
BUDGET_PER_EPISODE_SECONDS = 120
REQUEST_TIMEOUT = 30


def log(message: str) -> None:
    print(f"[prewarm] {message}", flush=True)


def signed_post(url: str, payload: dict) -> dict:
    body = json.dumps(payload).encode()
    secret = os.environ["PLAYER_SECRET"].encode()
    signature = hmac.new(secret, body, hashlib.sha256).hexdigest()
    request = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={"content-type": "application/json", "x-bridge-signature": signature},
    )
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
        return json.loads(response.read().decode("utf-8"))


def main() -> int:
    url = os.environ.get("PREWARM_URL", "").strip()
    if not url:
        log("PREWARM_URL tanımlı değil")
        return 2
    if not os.environ.get("PLAYER_SECRET") or not os.environ.get("CALLBACK_URL"):
        log("PLAYER_SECRET/CALLBACK_URL tanımlı değil")
        return 2

    try:
        data = signed_post(url, {})
    except Exception as error:  # ağ/site hatası: iş boşuna uzamasın
        log(f"liste alınamadı: {error!r}")
        return 1

    items = data.get("items") if isinstance(data, dict) else None
    if not isinstance(items, list) or not items:
        log("ısıtılacak bölüm yok")
        return 0

    log(f"{len(items)} bölüm ısıtılacak")
    done = 0
    for item in items:
        if not isinstance(item, dict):
            continue
        anime_id = item.get("animeId")
        episode = item.get("episode")
        titles = item.get("titles")
        if not isinstance(anime_id, int) or not isinstance(episode, int) or not isinstance(titles, list):
            continue

        os.environ["ANIME_ID"] = str(anime_id)
        os.environ["EPISODE"] = str(episode)
        os.environ["TITLES"] = json.dumps(titles)
        os.environ["MATCHES"] = json.dumps(item.get("matches") or [])
        os.environ["PRIORITY"] = json.dumps(item.get("priority") or [])
        os.environ["SKIP"] = json.dumps(item.get("skip") or [])

        R.DEADLINE = time.monotonic() + BUDGET_PER_EPISODE_SECONDS
        R.TIMINGS.clear()
        R.STATS.clear()
        R.ANIME_MATCHES.clear()

        log(f"bölüm {anime_id}/{episode}")
        try:
            payload = R.resolve()
        except Exception as error:  # tek bölümün hatası işi durdurmasın
            log(f"çözümleme hatası ({anime_id}/{episode}): {error!r}")
            payload = None

        if payload is None:
            R.post(
                {
                    "animeId": anime_id,
                    "episode": episode,
                    "provider": "none",
                    "sources": [],
                    "error": "no_source",
                    "timings": R.TIMINGS,
                    "cold": R.COLD,
                    "animeMatches": R.ANIME_MATCHES,
                    "providerStats": R.STATS,
                }
            )
            continue

        status = R.post(payload)
        log(f"bölüm {anime_id}/{episode} → http {status}")
        if status < 400:
            done += 1

    log(f"tamam: {done}/{len(items)} bölüm hazır")
    return 0


if __name__ == "__main__":
    sys.exit(main())
