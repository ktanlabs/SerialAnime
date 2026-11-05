/**
 * Oturum listesinde "hangi cihaz?" göstermek için User-Agent'ı insan okuyabilir hale getirir (saf, testli).
 * Kasıtlı olarak kaba tutulur: tarayıcı + işletim sistemi + cihaz türü. IP adresi gösterilmez/işlenmez.
 */
export type DeviceKind = "mobile" | "tablet" | "desktop" | "unknown";

export interface DescribedUserAgent {
  browser: string;
  os: string;
  device: DeviceKind;
}

export function describeUserAgent(userAgent: string | null | undefined): DescribedUserAgent {
  const ua = (userAgent ?? "").trim();
  if (ua === "") return { browser: "Bilinmeyen tarayıcı", os: "Bilinmeyen sistem", device: "unknown" };

  // Sıra önemli: Edge/Opera/Samsung/Chrome iOS kendilerini "Chrome"/"Safari" olarak da bildirir.
  const browser = /Edg(?:e|A|iOS)?\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser\//.test(ua)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS\//.test(ua)
          ? "Firefox"
          : /Chrome\/|CriOS\//.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Tarayıcı";

  const os = /Windows NT/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad|iPod/.test(ua)
        ? "iOS"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /CrOS/.test(ua)
            ? "ChromeOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "Bilinmeyen sistem";

  const device: DeviceKind = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))
    ? "tablet"
    : /Mobi|iPhone|iPod|Android/.test(ua)
      ? "mobile"
      : "desktop";

  return { browser, os, device };
}

export function userAgentLabel(userAgent: string | null | undefined): string {
  const { browser, os } = describeUserAgent(userAgent);
  return `${browser} · ${os}`;
}
