/**
 * Android uygulamasının yayınlanan sürümü — TEK KAYNAK.
 *
 * Yeni sürüm çıkarırken sırasıyla:
 *   1. `apps/mobile/app.json` içindeki `version` ve `android.versionCode` değerlerini artır,
 *   2. APK'yı derleyip `apps/web/public/downloads/SerialAnime-<sürüm>.apk` olarak kopyala,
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
  /** Siteye göre APK yolu (`public` altındaki dosya). */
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
  versionName: "1.2.0",
  versionCode: 3,
  apkPath: "/downloads/SerialAnime-1.2.0.apk",
  sizeBytes: 73848333,
  sha256: "f341265cf3d8b8bc62af22c79d3108b920ced6d4ad80bdeb06af4db14ccef39a",
  publishedAt: "2026-11-17",
  notes: [
    "Uygulama içinden güncelleme: yeni sürüm çıkınca tek dokunuşla indir ve kur.",
    "Oynatıcı akışı düzeltildi: HLS kaynakları artık ilk denemede açılıyor.",
    "Kaynak hazırlanırken oynat düğmesi durum kartıyla çakışmıyor; sunucu adı yerine \"HLS\" gösteriliyor.",
    "Oturum açmamışken profil köşesinde \"Giriş\" düğmesi.",
  ],
  mandatoryBelowVersionCode: 1,
  minAndroid: "Android 7.0+",
};

/** Baytı, indirme sayfasında gösterilecek "48 MB" biçimine çevirir. */
export function formatReleaseSize(bytes: number): string {
  if (!bytes) return "—";
  const mb = bytes / (1024 * 1024);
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
