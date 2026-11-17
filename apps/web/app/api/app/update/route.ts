import { NextResponse } from "next/server";
import { ANDROID_RELEASE } from "@/lib/app/release";

export const dynamic = "force-static";
export const revalidate = 300;

/**
 * Native uygulamanın sürüm denetimi. Oturum gerektirmez: uygulama açılışta (ve öne geldiğinde)
 * buraya bakar, `versionCode` kendi kurulu sürümünden büyükse güncelleme ekranını açar.
 *
 * Sürüm künyesi `lib/app/release.ts` içindedir; APK ile birlikte tek yerden güncellenir.
 */
export function GET() {
  const release = ANDROID_RELEASE;

  return NextResponse.json(
    {
      latest: {
        versionName: release.versionName,
        versionCode: release.versionCode,
        url: release.apkPath,
        sizeBytes: release.sizeBytes,
        sha256: release.sha256,
        publishedAt: release.publishedAt,
        notes: release.notes,
        minAndroid: release.minAndroid,
      },
      mandatoryBelowVersionCode: release.mandatoryBelowVersionCode,
    },
    {
      headers: {
        /* Uygulama sürümü sık değişmez; CDN'de 5 dakika tutulur, sonrasında tazelenir. */
        "cache-control": "public, max-age=300, s-maxage=300",
      },
    },
  );
}
