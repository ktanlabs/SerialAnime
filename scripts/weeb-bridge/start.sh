#!/usr/bin/env bash
#
# Codespaces köprüsü: weeb-cli REST sunucusu (8080) + ortak sır kapısı (8081).
# Idempotenttir; Codespace her açıldığında `.devcontainer` üzerinden çağrılır.
#
set -euo pipefail

BRIDGE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TOKEN_FILE="$HOME/.weeb-bridge-token"
LOG_DIR="${TMPDIR:-/tmp}"
export PATH="$HOME/.local/bin:$PATH"

if [ ! -s "$TOKEN_FILE" ]; then
  head -c 24 /dev/urandom | base64 | tr -d '\n=+/' > "$TOKEN_FILE"
  chmod 600 "$TOKEN_FILE"
fi
WEEB_PROXY_TOKEN="$(cat "$TOKEN_FILE")"
export WEEB_PROXY_TOKEN

if ! command -v weeb-cli >/dev/null 2>&1; then
  echo "[weeb-bridge] weeb-cli kuruluyor (ilk seferde 1-2 dakika)…"
  python3 -m pip install --user --quiet "weeb-cli[serve-restful]" ||
    python3 -m pip install --user --quiet --break-system-packages "weeb-cli[serve-restful]"
fi

if ! curl -fsS -m 2 http://127.0.0.1:8080/health >/dev/null 2>&1; then
  echo "[weeb-bridge] weeb-cli başlatılıyor (8080)"
  nohup weeb-cli serve restful --host 127.0.0.1 --port 8080 >"$LOG_DIR/weeb-cli.log" 2>&1 &
  for _ in $(seq 1 30); do
    curl -fsS -m 2 http://127.0.0.1:8080/health >/dev/null 2>&1 && break
    sleep 1
  done
fi

if ! curl -fsS -m 2 -H "x-player-token: $WEEB_PROXY_TOKEN" http://127.0.0.1:8081/health >/dev/null 2>&1; then
  echo "[weeb-bridge] sır kapısı başlatılıyor (8081)"
  WEEB_GATE_PORT=8081 nohup node "$BRIDGE_DIR/gate.mjs" >"$LOG_DIR/weeb-gate.log" 2>&1 &
  sleep 1
fi

if [ -n "${CODESPACE_NAME:-}" ]; then
  URL="https://${CODESPACE_NAME}-8081.app.github.dev"
else
  URL="http://localhost:8081"
fi

echo
echo "weeb-cli köprüsü hazır: $URL"
echo "Ports sekmesinde 8081 portu Public olmalı (devcontainer ayarlar)."
echo
echo "Vercel ortam değişkenleri:"
echo "  WEEB_API_URL=$URL"
echo "  WEEB_API_TOKEN=$WEEB_PROXY_TOKEN"
echo
echo "Sınama:"
echo "  curl -H \"x-player-token: $WEEB_PROXY_TOKEN\" \"$URL/api/providers\""
