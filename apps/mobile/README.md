# SerialAnime — Android uygulaması (telefon + TV)

Sitenin aynı backend'ini kullanan **gerçek native** uygulama: React Native (Expo) + expo-router.
WebView kabuğu değildir — her ekran native bileşenlerle çizilir, video ExoPlayer'da oynar.

Tek APK hem telefonda hem Android TV'de çalışır (manifestoda `LEANBACK_LAUNCHER` ve `android:banner`).
Uygulama TV'de (`Platform.constants.uiMode === "tv"`) düzeni kendiliğinden büyütür.

## Ortak noktalar

| Konu | Web | Uygulama |
| --- | --- | --- |
| Veri | Next.js sunucu fonksiyonları | `/api/app/*` uç noktaları (aynı `lib` fonksiyonları) |
| Oturum | httpOnly çerez | `Authorization: Bearer …` (Better Auth `bearer` eklentisi) |
| Tema | `app/globals.css` (OKLCH) | `src/theme.ts` (aynı değerlerin sRGB karşılığı) |
| Oynatıcı | hls.js + `/api/player/stream` | expo-video + aynı köprü (`pending` yoklaması, bozuk kaynak bildirimi) |
| 18+ / Safe Mode | Sunucuda | Sunucuda; uygulama yalnızca `x-safe-mode` başlığı gönderir |

## Çalıştırma

```bash
cd apps/mobile
npm install
npx expo start          # Metro; cihazda Expo Go ile açılabilir
```

Sunucu adresi varsayılan olarak `https://serialanime.vercel.app`. Farklı bir dağıtım için:

```bash
EXPO_PUBLIC_API_URL=https://ornek-alan-adi.com npx expo start
```

Uygulama içinde **Ayarlar → Sunucu** alanından da değiştirilebilir.

## APK üretme

Gereksinimler: JDK 17, Android SDK (platform 36, build-tools 36, NDK 27), Node 20+.

```bash
ANDROID_HOME=/yol/android-sdk bash scripts/build-apk.sh
# → apps/mobile/dist/SerialAnime.apk
```

Release derlemesi `debug.keystore` ile imzalanır: cihaza yan yükleme (sideload) için yeterlidir.
Play Store yayını için kendi keystore'unuzu `android/app/build.gradle` içindeki `release` imzasına bağlayın.

## Sürüm yayınlama (uygulama içi güncelleme)

Kurulu uygulama, açılışta ve öne geldiğinde `GET /api/app/update` adresine bakar. Yayındaki
`versionCode` kendi `versionCode`'undan büyükse "Yeni sürüm hazır" ekranı açılır; **Güncelle**
APK'yı indirip Android'in sistem kurulum ekranına verir. Kurulumu onaylamak kullanıcıda kalır
(yan yüklemede sessiz kurulum Android tarafından engellenir).

Sürüm çıkarma adımları:

1. `app.json` → `version` ve `android.versionCode` değerlerini artır (kod her yayında artmalı).
2. `bash scripts/build-apk.sh` ile APK'yı derle.
3. APK'yı `apps/web/public/downloads/SerialAnime-<sürüm>.apk` olarak kopyala.
4. `apps/web/lib/app/release.ts` içindeki künyeyi güncelle: `versionName`, `versionCode`,
   `apkPath`, `sizeBytes` (`stat -c%s`), `sha256` (`sha256sum`), `publishedAt`, `notes`.
   Zorunlu güncelleme istiyorsan `mandatoryBelowVersionCode` değerini eski kodların üstüne çek.
5. Siteyi yayınla; kurulu uygulamalar bir sonraki açılışta haberi alır.

Kurulum akışının native tarafı `plugins/with-apk-updater.js` içindedir: `REQUEST_INSTALL_PACKAGES`
izni ve `content://` paylaşımı için FileProvider (`<paket>.updater`). Bu yüzden native tarafı
değiştiren bir sürümden sonra `expo prebuild` gerekir; JS değişiklikleri APK'nın içine gömüldüğü
 için yeni APK yayınlanmadan cihazlara ulaşmaz.

## Ekranlar

- **Ana sayfa** — vitrin, kaldığın yer, "Senin için", sezon, trend, yeni, topluluk, türler
- **Keşfet** — arama, tür ve sıralama süzgeçleri, sonsuz liste
- **Kitaplık** — durum/beğeni/kayıt süzgeçleri, bölüm ilerlemesi
- **Topluluk** — gönderi paylaşma, beğeni, kaydetme
- **Anime detayı** — künye, bölüm listesi, puan, benzer animeler
- **Oynatıcı** — özel kontroller (ortada oynat/duraklat, ±10 sn, sürükleyerek sarma, hız, kaynak/bölüm seçimi, açılışı atla), kaldığı yerden devam, otomatik sonraki bölüm
- **Mesajlar**, **Bildirimler**, **Profil**, **Ayarlar** (tema, Safe Mode, hesap dondurma/silme, sunucu, yasal bağlantılar)

## Bilinen kısıtlar

- **Google ile giriş** uygulamada yok: native OAuth istemci kimliği (Android paket adı + SHA-1) gerektirir.
  E-posta/şifre girişi ve kayıt tam çalışır.
- TV'de D-pad gezinmesi Android'in yerel odak motoruyla yürür (`focusable` + odak halkası).
  `react-native-tvos` çatalı kullanılmadığı için "odak hafızası" gibi TV'ye özel yardımcılar yoktur.

## iOS (imzasız IPA)

iOS uygulaması **yalnızca macOS + Xcode** ile derlenebilir; bu depo Linux'ta derleme yapmıyorsa
`.github/workflows/ios-unsigned.yml` işi GitHub'ın macOS runner'ında imzasız IPA üretir.

- Üretim: Actions → **iOS imzasız IPA** → *Run workflow*. Çıktı, iş bitince artifact olarak iner
  (`SerialAnime-unsigned-ipa`).
- İş `macos-26` runner'ında çalışır: Expo'nun `ExpoModulesJSI` betiği Swift 6.2 istediği için
  Xcode 16 (Swift 6.1) yetmiyor.
- Paket içeriği: `Payload/SerialAnime.app`, `bundleIdentifier = com.serialanime.app`,
  sürüm `app.json` içindeki `version` / `ios.buildNumber` değerlerinden gelir (Android `versionCode`
  ile aynı numarayı kullanırız). Yeni sürümde `app.json` → `version`, `ios.buildNumber`,
  `android.versionCode` üçü birden artırılır; `main` dalına `apps/mobile/**` değişikliği
  gönderildiğinde iş kendiliğinden de çalışır.
- Artifact inince `Payload`'ı doğrula, IPA'yı `apps/web/public/downloads/SerialAnime-<sürüm>-unsigned.ipa`
  olarak kopyala ve `apps/web/lib/app/release.ts` içindeki `IOS_RELEASE` künyesini güncelle
  (`buildNumber`, `ipaPath`, `sizeBytes`, `sha256`, `publishedAt`).
- İmzasız IPA cihaza doğrudan kurulamaz: Sideloadly / AltStore ile kendi Apple ID'nle imzalanır
  (ücretsiz hesapla 7 gün geçerli) ya da jailbreak/TrollStore ortamında kurulur.
- iOS'ta uygulama içi güncelleme **yoktur** (sistem yan yüklemede buna izin vermez): güncelleme
  ekranı yalnızca yeni sürümü duyurur ve indirme sayfasını açar.
- Apple TV kapsam dışı: tvOS ayrı bir hedef ve ayrı bir derleme akışı gerektirir.
