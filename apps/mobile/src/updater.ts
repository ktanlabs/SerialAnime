import * as Application from "expo-application";
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import { getBaseUrl, mediaUrl } from "./api";

/**
 * Uygulama içi güncelleme.
 *
 * Sitenin `/api/app/update` ucu yayınlanan APK'nın künyesini döner (tek kaynak: `lib/app/release.ts`).
 * Kurulu `versionCode` daha küçükse APK indirilir ve Android'in sistem kurulum ekranına verilir —
 * yan yükleme yapılan uygulamalarda kurulumu onaylamak kullanıcıda kalır (Android güvenlik kuralı).
 */

export interface ReleaseInfo {
  versionName: string;
  versionCode: number;
  url: string;
  sizeBytes: number;
  sha256: string;
  publishedAt: string;
  notes: string[];
  minAndroid: string;
}

export interface UpdateState {
  /** Yeni sürüm var mı? */
  available: boolean;
  /** Bu kurulum güncellemeyi erteleyemez mi? */
  mandatory: boolean;
  /** Kurulu sürüm kodu. */
  installedCode: number;
  latest: ReleaseInfo | null;
}

const CHECK_TIMEOUT_MS = 8000;

/**
 * Uygulama içinden APK indirip kurmak Android'e özgü. iOS'ta yan yüklenen uygulamalar kendini
 * güncelleyemez (sistem izin vermez): orada ekran yalnızca yeni sürümü duyurur ve indirme
 * sayfasını açar.
 */
export const supportsInAppInstall = Platform.OS === "android";

/**
 * Kurulu yapı numarası.
 *
 * Android'de `versionCode`, iOS'ta `CFBundleVersion` (buildNumber) okunur. iOS'ta eskiden 0
 * döndüğü için güncelleme yokken bile "yeni sürüm var" ekranı açılıyordu; iki platform da artık
 * kendi yapı numarasını karşılaştırır.
 */
export function installedVersionCode(): number {
  const parsed = Number(Application.nativeBuildVersion);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function installedVersionName(): string {
  return Application.nativeApplicationVersion ?? "—";
}

interface IosReleaseInfo {
  versionName: string;
  buildNumber: string;
  ipaPath: string;
  sizeBytes: number;
  sha256: string;
  publishedAt: string;
  minIos: string;
  notes: string[];
}

interface UpdatePayload {
  latest?: Partial<ReleaseInfo>;
  mandatoryBelowVersionCode?: number;
  ios?: IosReleaseInfo;
}

/** Sunucudaki yayın künyesini okur; ağ hatasında `available: false` döner (uygulama açılır kalır). */
export async function checkForUpdate(): Promise<UpdateState> {
  const installedCode = installedVersionCode();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

  let payload: UpdatePayload | null = null;
  try {
    const response = await fetch(`${getBaseUrl()}/api/app/update`, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    if (response.ok) payload = (await response.json()) as UpdatePayload;
  } catch {
    payload = null;
  } finally {
    clearTimeout(timer);
  }

  /*
   * iOS yapısı ayrı künyeden gelir: IPA uygulama içinden kurulamaz, ekran yalnızca duyurur.
   * `buildNumber` Android'in `versionCode`'uyla aynı numarayı kullanır.
   */
  if (Platform.OS === "ios") {
    const ios = payload?.ios;
    const build = Number(ios?.buildNumber);
    if (!ios || !Number.isFinite(build)) {
      return { available: false, mandatory: false, installedCode, latest: null };
    }
    const info: ReleaseInfo = {
      versionName: ios.versionName,
      versionCode: build,
      url: mediaUrl(ios.ipaPath) ?? ios.ipaPath,
      sizeBytes: ios.sizeBytes ?? 0,
      sha256: ios.sha256 ?? "",
      publishedAt: ios.publishedAt ?? "",
      notes: Array.isArray(ios.notes) ? ios.notes : [],
      minAndroid: ios.minIos ?? "",
    };
    return { available: build > installedCode, mandatory: false, installedCode, latest: info };
  }

  const latest = payload?.latest;
  if (!latest || typeof latest.versionCode !== "number" || !latest.url) {
    return { available: false, mandatory: false, installedCode, latest: null };
  }

  const info: ReleaseInfo = {
    versionName: latest.versionName ?? String(latest.versionCode),
    versionCode: latest.versionCode,
    url: mediaUrl(latest.url) ?? latest.url,
    sizeBytes: latest.sizeBytes ?? 0,
    sha256: latest.sha256 ?? "",
    publishedAt: latest.publishedAt ?? "",
    notes: Array.isArray(latest.notes) ? latest.notes.filter((note) => typeof note === "string") : [],
    minAndroid: latest.minAndroid ?? "",
  };

  const available = info.versionCode > installedCode;
  const mandatoryBelow = payload?.mandatoryBelowVersionCode ?? 0;
  return {
    available,
    mandatory: available && installedCode < mandatoryBelow,
    installedCode,
    latest: info,
  };
}

/**
 * APK'yı önbelleğe indirir. `onProgress` 0–1 arası oran alır (boyut bilinmiyorsa null).
 * İndirme bitince dosya yolu döner; boyut sunucudaki künyeyle uyuşmazsa hata verir.
 */
export async function downloadApk(
  release: ReleaseInfo,
  onProgress: (ratio: number | null) => void,
): Promise<string> {
  if (!FileSystem.cacheDirectory) throw new Error("no_cache_dir");
  // Dosya adı sürümü içerir: yarıda kalan indirme bir sonraki sürümle karışmaz.
  const target = `${FileSystem.cacheDirectory}SerialAnime-${release.versionName}.apk`;

  const existing = await FileSystem.getInfoAsync(target).catch(() => null);
  if (existing?.exists && release.sizeBytes > 0 && existing.size === release.sizeBytes) {
    onProgress(1);
    return target;
  }
  if (existing?.exists) await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => undefined);

  const resumable = FileSystem.createDownloadResumable(release.url, target, {}, (progress) => {
    const total = progress.totalBytesExpectedToWrite;
    onProgress(total > 0 ? Math.min(1, progress.totalBytesWritten / total) : null);
  });

  const result = await resumable.downloadAsync();
  if (!result?.uri) throw new Error("download_failed");

  const info = await FileSystem.getInfoAsync(result.uri).catch(() => null);
  if (release.sizeBytes > 0 && info?.exists && info.size && Math.abs(info.size - release.sizeBytes) > 2048) {
    throw new Error("size_mismatch");
  }
  onProgress(1);
  return result.uri;
}

/**
 * Sistem kurulum ekranını açar.
 *
 * `file://` adresi Android 7+ üzerinde paylaşılamaz (FileUriExposedException); bu yüzden APK,
 * manifestte tanımlı FileProvider üzerinden `content://` adresiyle verilir
 * (bkz. `plugins/with-apk-updater.js`). Adres şeması: `content://<paket>.updater/cache/<dosya>`.
 */
export async function installApk(fileUri: string): Promise<void> {
  const applicationId = Application.applicationId ?? "com.serialanime.app";
  const fileName = fileUri.split("/").pop();
  if (!fileName) throw new Error("bad_file");

  // Modül yalnızca Android'de var; tembel yüklenir ki iOS paketi etkilenmesin.
  const { startActivityAsync } = await import("expo-intent-launcher");
  const contentUri = `content://${applicationId}.updater/cache/${fileName}`;
  await startActivityAsync("android.intent.action.VIEW", {
    data: contentUri,
    type: "application/vnd.android.package-archive",
    flags: 1, // Intent.FLAG_GRANT_READ_URI_PERMISSION
  });
}

/** "Bilinmeyen kaynaklardan yükleme" izni kapalıysa açılacak ayar ekranı. */
export async function openInstallPermissionSettings(): Promise<void> {
  const applicationId = Application.applicationId ?? "com.serialanime.app";
  const { startActivityAsync } = await import("expo-intent-launcher");
  await startActivityAsync("android.settings.MANAGE_UNKNOWN_APP_SOURCES", {
    data: `package:${applicationId}`,
  }).catch(() => undefined);
}

/** Yedek yol: tarayıcıdan indirme (indirme akışı bozulursa). */
export function releasePageUrl(): string {
  return `${getBaseUrl()}/uygulama-indir`;
}
