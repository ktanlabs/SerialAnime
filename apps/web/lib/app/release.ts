/**
 * Android uygulamasının yayınlanan sürümü — TEK KAYNAK.
 * (iOS karşılığı aşağıdaki `IOS_RELEASE` kaydıdır; uygulama içi güncelleme yalnızca Android'de var.)
 *
 * Yeni sürüm çıkarırken sırasıyla:
 *   1. `apps/mobile/app.json` içindeki `version` ve `android.versionCode` değerlerini artır,
 *   2. APK'yı derleyip `apps/web/public/downloads/SerialAnime-<sürüm>.apk` olarak kopyala
 *      (100 MB'ı aşan universal APK git'e giremez: o durumda dosya harici bir adrese yüklenir ve
 *      `apkPath` tam URL olarak yazılır — 1.4.0 böyle yayınlandı),
 *   3. aşağıdaki künyeyi (versionName, versionCode, apkPath, sizeBytes, sha256, notes, publishedAt)
 *      güncelle.
 *
 * `/api/app/update` bu kaydı döner; uygulama kendi `versionCode`'u ile karşılaştırıp güncelleme
 * ekranını açar, APK'yı indirip sistem kurulum ekranına verir. İndirme sayfası da aynı kaydı okur,
 * böylece sitedeki bağlantı ile uygulamanın gördüğü sürüm asla ayrışmaz.
 */

export interface AndroidRelease {
  /** Kullanıcıya gösterilen sürüm (örn. "1.2.0"). */
  versionName: string;
  /** Android `versionCode`: güncelleme karşılaştırması bununla yapılır, her yayında artmalı. */
  versionCode: number;
  /**
   * APK adresi: `public` altındaki dosya için `/downloads/…`, harici barındırma için tam `https://` URL.
   * Her iki biçim de indirme sayfasında ve uygulama içi güncelleyicide doğrudan kullanılır.
   */
  apkPath: string;
  /** Dosya boyutu (bayt) — indirme sonrası doğrulama için. */
  sizeBytes: number;
  /** APK'nın SHA-256 özeti — indirme sayfasında doğrulama bilgisi olarak gösterilir. */
  sha256: string;
  /** Yayın günü (YYYY-MM-DD). */
  publishedAt: string;
  /** Güncelleme ekranında listelenen yenilikler. */
  notes: string[];
  /** Bu koddan eski kurulumlar güncellemeyi erteleyemez ("zorunlu güncelleme"). */
  mandatoryBelowVersionCode: number;
  /** İndirme sayfasında gösterilen minimum Android sürümü. */
  minAndroid: string;
}

export const ANDROID_RELEASE: AndroidRelease = {
  versionName: "3.2.1",
  versionCode: 8,
  apkPath: "https://github.com/ktanlabs/SerialAnime/releases/download/v3.2.1/SerialAnime-3.2.1.apk",
  sizeBytes: 5136380,
  sha256: "b3c51254b5a6cb442d95a29088dbe6f6783f7361133411785ef82e26bd662ced",
  publishedAt: "2026-12-13",
  notes: [
    "Android TV modu: büyük ekran arayüzü ve QR ile telefon eşleştirme",
    "TV uygulama simgesi/banner düzeltildi",
    "TV algılama güçlendirildi",
    "Oynatıcı sıfırdan yeniden yazıldı: Android'de video, iOS'ta çökme giderildi",
    "Eşleştirme artık 6 haneli kodla da yapılabiliyor",
    "Giriş, doğrulama ve oturum akışı düzeltildi",
  ],
  mandatoryBelowVersionCode: 1,
  minAndroid: "Android 7.0+",
};

export interface IosRelease {
  /** Kullanıcıya gösterilen sürüm (Android ile aynı: "1.2.0"). */
  versionName: string;
  /** iOS `buildNumber` — Android `versionCode` ile aynı numarayı kullanırız. */
  buildNumber: string;
  /** Siteye göre IPA yolu (`public` altındaki dosya). */
  ipaPath: string;
  /** Dosya boyutu (bayt). */
  sizeBytes: number;
  /** IPA'nın SHA-256 özeti — indirme sayfasında doğrulama bilgisi olarak gösterilir. */
  sha256: string;
  /** Yayın günü (YYYY-MM-DD). */
  publishedAt: string;
  /** İndirme sayfasında gösterilen minimum iOS sürümü. */
  minIos: string;
  /** Uygulama paket kimliği (sideload aracında görünen ad). */
  bundleId: string;
}

/**
 * iOS yapısı (imzasız IPA).
 *
 * IPA yalnızca macOS + Xcode ile üretilebildiği için GitHub Actions'taki
 * `.github/workflows/ios-unsigned.yml` işiyle derlenir; artifact indirilip buraya kopyalanır ve
 * künyesi güncellenir. iOS'ta uygulama içi güncelleme mümkün değildir: yeni sürüm yine bu sayfadan
 * indirilip yeniden imzalanarak kurulur.
 */
export const IOS_RELEASE: IosRelease = {
  versionName: "3.2.1",
  buildNumber: "8",
  ipaPath: "https://github.com/ktanlabs/SerialAnime/releases/download/v3.2.1/SerialAnime-3.2.1-unsigned.ipa",
  sizeBytes: 1702629,
  sha256: "de75da4478007d1bb4ff8c06c6b0f23d3aef48888de4a07350a11da7072d31e9",
  publishedAt: "2026-12-12",
  minIos: "iOS 16.4+",
  bundleId: "com.serialanime.app",
};

/** Baytı, indirme sayfasında gösterilecek "70 MB" gibi çevirir. */
export function formatReleaseSize(bytes: number): string {
  if (!bytes) return "—";
  const mb = bytes / (1000 * 1000);
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

/** YYYY-MM-DD → "17 Kasım 2026". */
export function formatReleaseDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  const months = [
    "Ocak",
    "Şubat",
    "Mart",
    "Nisan",
    "Mayıs",
    "Haziran",
    "Temmuz",
    "Ağustos",
    "Eylül",
    "Ekim",
    "Kasım",
    "Aralık",
  ];
  return `${day} ${months[month - 1] ?? ""} ${year}`.trim();
}
