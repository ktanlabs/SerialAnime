# SerialAnime mobil ve TV uygulamaları

Sitenin temasını taşıyan iki native kabuk: **telefon** (`apps/mobile`, Android + iOS) ve
**Android TV** (`apps/tv`). İkisi de aynı React çekirdeğini (`packages/app-core`) kullanır ama
yerleşimleri ayrıdır: telefonda başparmakla, TV'de kumandayla gezilir.

```
packages/app-core   tema tokenları, site API istemcisi, sorgu önbelleği, oturum, ortak poster
apps/mobile         Capacitor + React (portre, 5 sekme, tam ekran oynatıcı)
apps/tv             Capacitor + React (10-feet arayüz, D-pad odak motoru)
```

## Neden Capacitor?

Site zaten React + TypeScript. Capacitor, aynı arayüz kodunu native kabuğa koyar ve
Android/iOS için gerçek bir APK/IPA üretir. Böylece:

- tema tek kaynaktan gelir (`packages/app-core/src/theme.css`, sitenin `globals.css` tokenları),
- veri sitenin kendi backend'inden gelir: arayüz ayrı, kaynak tek (katalog, kitaplık, ilerleme, topluluk),
- oturum `Bearer` token ile taşınır (Capacitor WebView çerez gönderemez); giriş sitenin Better Auth ucundan yapılır,
- uygulamaya özel ayarlar (tema, arama geçmişi, sunucu adresi) cihazda `localStorage`'da tutulur,
- native dokunuşlar (haptik, durum çubuğu, sistem paylaşımı, açılış ekranı) plugin'lerle gelir.

Alternatif (React Native/Flutter) tema ve veri katmanını ikinci kez yazmayı gerektirirdi.

## Özellikler

### Telefon (`apps/mobile`)

| Bölüm | Ne var |
|---|---|
| Ana Sayfa | Sitenin vitrini, "devam edenler" rafı, sezon/trend/yeni rafları (`/api/app/home`) |
| Keşfet | Tür/biçim/sezon/yıl süzgeçleri, sıralama, sayfalı ızgara (`/api/app/catalog`) |
| Arama | Sitenin arama kuralı (`normalizeSearchQuery`), son aramalar (`/api/app/catalog?q=`) |
| Detay | Künye, topluluk puanı, türler, bölüm listesi + izleme durumu, kütüphane/beğeni/kaydetme |
| Oynatıcı | Sitenin `/api/player/stream` kaynağı (HLS/MP4), hız, ±10 sn, ilerleme `/api/progress`'e yazılır |
| Kitaplık | Sitenin 5 durumu, süzgeçler, devam edenler (`/api/app/library`) |
| Takvim | Sezon seçici + yaklaşan yayın programı (`/api/app/calendar`) |
| Profil | Seviye/XP, 6 istatistik, 8 rozet, etkinlik akışı |
| Ayarlar | Açık/koyu/AMOLED, vurgu rengi (OKLCH açısı), yazı boyutu, sakin hareket, oto-sonraki bölüm, veri tasarrufu, sıfırlama |
| İlk açılış | 4 adımlı tanıtım, atlanabilir |

### Android TV (`apps/tv`)

- **Sol ray gezinme** ve 10-feet tipografi (koltuktan okunur ölçek).
- **D-pad odak motoru** (`src/lib/focus.ts`): oklar geometriye göre en yakın öğeye gider, aynı
  satır önceliklidir; odaklanan öğe büyür, parlar ve görünür alana kaydırılır.
- Billboard vitrin, raflar, ızgara keşif, sezonluk kitaplık, bölüm ızgarası.
- **Kumandayla arama**: harf ızgarası, sil/temizle.
- Oynatıcı kumandası: OK oynat/duraklat, ◀ ▶ ±10 sn, ▲ ▼ ±60 sn, geri tuşu çıkar.
- Android manifest: `LEANBACK_LAUNCHER`, `android:banner` (320×180), dokunmatik ekran
  `required=false`, yatay yönlendirme.

## Veri

Uygulama **sitenin backend'ini birebir kullanır**; kendi veri kopyası yoktur. Arayüz uçları
`apps/web/app/api/app/*` altında ve iş kuralları kopyalanmadan sitenin `lib/*` fonksiyonları
çağrılarak yazıldı:

| Uç | Karşılığı |
|---|---|
| `/api/app/bootstrap` | oturum, profil özeti, okunmamış bildirim |
| `/api/app/home` | ana sayfa rafları (vitrin, devam edenler, sezon, trend, yeni) |
| `/api/app/catalog` | süzgeçli katalog + arama (site `/anime`, `/api/search`) |
| `/api/app/anime/[slug]` | detay, kütüphane kaydı, bölümler, topluluk sayıları, kaldığı yer |
| `/api/app/calendar` | sezon kataloğu + yaklaşan yayın programı |
| `/api/app/library` | kitaplık (site `/listelerim`) |
| `/api/app/profile` | profil, XP, rozetler, etkinlik |

Yazma işlemleri doğrudan sitenin uçlarına gider: `/api/library/[animeId]`,
`/api/progress`, `/api/settings/*`. Oturum `Authorization: Bearer` başlığıyla taşınır
(Better Auth `bearer()` eklentisi); `apps/web/proxy.ts` yalnızca Capacitor'un sabit native
kaynaklarına (`https://localhost`, `capacitor://localhost`) CORS izni verir.

Sunucu adresi Ayarlar'dan değiştirilebilir (varsayılan `https://serialanime.vercel.app`).
Cover görseli olmayan başlıklarda `Poster` bileşeni tipografik kapak çizer.

## Derleme

Gereken: Node 22+, pnpm, **JDK 21**, Android SDK (`platforms;android-35`, `build-tools;35.0.0`).

```bash
pnpm install

# Android APK (mobil + TV)
node scripts/build-android.mjs            # debug (kurulabilir)
node scripts/build-android.mjs --release  # + imzasız release
```

Betik `JAVA_HOME` ve `ANDROID_HOME` arar; yoksa `~/tools` altındaki kurulumları kullanır.
Çıktılar `artifacts/apk/` altına kopyalanır; kurulum `adb install -r <dosya>.apk`.

Ayrı ayrı:

```bash
pnpm mobile:dev                       # tarayıcıda mobil arayüz (Vite, 5173)
pnpm tv:dev                           # tarayıcıda TV arayüzü (Vite, 5174)
pnpm --filter @serialanime/mobile build && pnpm mobile:sync && (cd apps/mobile/android && ./gradlew assembleDebug)
pnpm --filter @serialanime/tv build && (cd apps/tv/android && ./gradlew assembleDebug)
```

### iOS — imzasız IPA

iOS uygulamaları yalnızca macOS + Xcode ile derlenir. Linux'ta bu adım teknik olarak yapılamaz.

```bash
node scripts/build-ios-unsigned.mjs   # macOS'te: pod install + xcodebuild (imzasız) + Payload zip
```

İmzasız IPA'yı cihaza kurmak için kendi sertifikanla yeniden imzalamak gerekir (Sideloadly,
AltStore veya Xcode'un ücretsiz geliştirici hesabı). Linux/Windows'ta aynı çıktı için
**Actions → "Uygulamalar (APK + IPA)"** iş akışını çalıştır; `serialanime-ipa-unsigned`
artifact'ı iner.

### Simgeler

```bash
node scripts/app-assets.mjs                  # kaynakları üret (sitenin logosundan)
(cd apps/mobile && npx capacitor-assets generate --android --ios)
(cd apps/tv && npx capacitor-assets generate --android)
```

## Yayın imzası (release)

`--release` çıktısı **imzasız** APK'dır. Mağazaya/sideload'a imzalı sürüm için:

```bash
keytool -genkeypair -v -keystore serialanime.keystore -alias serialanime \
  -keyalg RSA -keysize 2048 -validity 10000
```

Ardından `apps/mobile/android/app/build.gradle` içine `signingConfigs.release` ekleyip
anahtarı **repoya koymadan** ortam değişkenleriyle besle (`KEYSTORE_PATH`, `KEYSTORE_PASSWORD`,
`KEY_ALIAS`, `KEY_PASSWORD`). Anahtar dosyası asla commit edilmez.

## Bilinen sınırlar

- iOS derlemesi bu depoda Linux CI'da çalışmaz; macOS işi ayrıdır.
- Uygulamalar sitenin dağıtılmış sürümüne bağlanır: `/api/app/*` uçları ve bearer/CORS değişiklikleri
  ancak site yeniden dağıtıldıktan sonra canlıda çalışır (eski dağıtımda bu uçlar 404 döner).
- Topluluk akışı, mesajlar, moderasyon ve yönetim ekranları uygulamada yok; bunlar sitede kalır.
- Video kaynağı yalnızca hak sahipliği belgesiyle eklenen bölümler için döner; kaynak yoksa
  oynatıcı `no_source` durumunu açıkça yazar.
- APK'lar debug anahtarıyla imzalıdır (kurulabilir, mağazaya yüklenemez).

## Yol haritası

1. **Topluluk** — gönderi akışı, yorumlar ve bildirimler (site `/api/posts`, `/api/notifications`).
2. **Çevrimdışı önbellek** — son görüntülenen katalog ve kitaplık için salt-okunur kopya.
3. **Çevrimdışı indirme** — hak sahipliği belgelenmiş kaynaklar için şifreli yerel kopya
   (Capacitor Filesystem + cihaz anahtarı).
4. **Bildirimler** — yeni bölüm ve sezon başlangıcı (yerel bildirim, push değil).
5. **TV'de profil seçimi** — birden fazla izleyici, aynı cihazda ayrı kitaplıklar.
6. **Tablet yerleşimi** — iki sütunlu detay ve daha büyük ızgara (≤1 günlük iş).
