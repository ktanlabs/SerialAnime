import { NextResponse } from "next/server";
import { ANDROID_RELEASE, IOS_RELEASE } from "@/lib/app/release";

export const dynamic = "force-static";
export const revalidate = 300;

/**
 * Native uygulamanın sürüm denetimi. Oturum gerektirmez: uygulama açılışta (ve öne geldiğinde)
 * buraya bakar, kendi yapı numarası yayınlanandan küçükse güncelleme ekranını açar.
 *
 * Sürüm künyeleri `lib/app/release.ts` içindedir; APK/IPA ile birlikte tek yerden güncellenir.
 * iOS'ta uygulama içi kurulum yoktur: künye, ekranın indirme sayfasını açması için yeterlidir.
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
      ios: {
        versionName: IOS_RELEASE.versionName,
        buildNumber: IOS_RELEASE.buildNumber,
        ipaPath: IOS_RELEASE.ipaPath,
        sizeBytes: IOS_RELEASE.sizeBytes,
        sha256: IOS_RELEASE.sha256,
        publishedAt: IOS_RELEASE.publishedAt,
        minIos: IOS_RELEASE.minIos,
        notes: release.notes,
      },
    },
    {
      headers: {
        /* Uygulama sürümü sık değişmez; CDN'de 5 dakika tutulur, sonrasında tazelenir. */
        "cache-control": "public, max-age=300, s-maxage=300",
      },
    },
  );
}
