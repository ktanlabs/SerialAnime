import { isReleaseChannel, type VersionInfo } from "@ktanime/shared";
import pkg from "../package.json";

/**
 * Faz 0: sürüm bilgisi package.json + ortam değişkenlerinden okunur.
 * Faz 7'de DB'deki sürüm kaydına (notlar, yayın zamanı, kanal) taşınacak.
 */
export function getVersionInfo(): VersionInfo {
  const rawChannel = process.env.APP_RELEASE_CHANNEL;
  const channel = isReleaseChannel(rawChannel) ? rawChannel : "alpha";

  return {
    buildId: process.env.VERCEL_GIT_COMMIT_SHA ?? "dev",
    version: pkg.version,
    channel,
    releasedAt: null,
    notes: [],
  };
}
