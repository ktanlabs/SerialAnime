#!/usr/bin/env bash
#
# SerialAnime — Android APK derleme betiği.
#
# Tek APK hem telefon/tablet hem Android TV'ye kurulur: manifestoda LEANBACK_LAUNCHER ve
# android:banner var; uygulama TV'de (uiMode=tv) kendiliğinden TV düzenine geçer.
#
# Gereksinimler: JDK 17, Android SDK (platform 36 + build-tools 36 + NDK 27), Node 20+.
#   ANDROID_HOME tanımlı olmalı.
#
# Kullanım:
#   bash scripts/build-apk.sh                  # native projeyi üretir + release APK derler
#   SKIP_PREBUILD=1 bash scripts/build-apk.sh  # mevcut android/ klasörüyle yalnızca derler
#
# NOT: Release derlemesi varsayılan olarak `debug.keystore` ile imzalanır — cihaza yan yüklemek
# (sideload) için yeterlidir. Play Store'a yükleyecekseniz kendi keystore'unuzu tanımlayıp
# `android/app/build.gradle` içindeki `release` imzasını ona bağlayın.
#
set -euo pipefail

cd "$(dirname "$0")/.."

: "${ANDROID_HOME:=${ANDROID_SDK_ROOT:-}}"
if [ -z "$ANDROID_HOME" ]; then
  echo "HATA: ANDROID_HOME tanımlı değil (Android SDK yolu)." >&2
  exit 1
fi
export ANDROID_HOME
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

if [ "${SKIP_PREBUILD:-0}" != "1" ]; then
  echo "▸ Native Android projesi üretiliyor (expo prebuild)"
  npx expo prebuild --platform android --no-install --clean
fi

echo "▸ Release APK derleniyor (ilk derlemede Gradle bağımlılıkları indirilir, birkaç dakika sürer)"
(cd android && ./gradlew :app:assembleRelease --no-daemon --console=plain)

mkdir -p dist
APK="$(find android/app/build/outputs/apk/release -name '*.apk' | head -1)"
if [ -z "$APK" ]; then
  echo "HATA: APK üretilemedi." >&2
  exit 1
fi
cp "$APK" dist/SerialAnime.apk
echo "✓ APK hazır: $(pwd)/dist/SerialAnime.apk"
ls -lh dist/SerialAnime.apk
