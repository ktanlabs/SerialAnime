import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Monitor,
  ShieldCheck,
  Smartphone,
  Tv,
} from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { ButtonLink, Page, PageHeader, Panel } from "@/components/ui/kit";
import {
  ANDROID_RELEASE,
  IOS_RELEASE,
  formatReleaseDate,
  formatReleaseSize,
} from "@/lib/app/release";
import { SITE_NAME } from "@/lib/core/site";

export const metadata: Metadata = {
  title: "Uygulamayı indir",
  description: `${SITE_NAME}'ı indir: Android APK'sı (telefon ve Android TV), imzasız iOS IPA'sı ya da tarayıcı uygulaması.`,
};

/**
 * İndirme sayfası — platforma göre tek bakışta karar.
 *
 * Önce "hangi cihazdasın?" kartları, sonra yalnızca gereken kurulum notları. Künye tek kaynaktan
 * (`lib/app/release.ts`) gelir; uygulamanın güncelleme denetimi de aynı kaydı okur.
 */
const APK = {
  href: ANDROID_RELEASE.apkPath,
  version: ANDROID_RELEASE.versionName,
  size: formatReleaseSize(ANDROID_RELEASE.sizeBytes),
  updated: formatReleaseDate(ANDROID_RELEASE.publishedAt),
  minAndroid: ANDROID_RELEASE.minAndroid,
  sha256: ANDROID_RELEASE.sha256,
} as const;

const IPA = {
  href: IOS_RELEASE.ipaPath,
  version: IOS_RELEASE.versionName,
  build: IOS_RELEASE.buildNumber,
  size: formatReleaseSize(IOS_RELEASE.sizeBytes),
  minIos: IOS_RELEASE.minIos,
  bundleId: IOS_RELEASE.bundleId,
} as const;

const PLATFORM_NOTES = [
  {
    icon: Smartphone,
    title: "Android telefon / tablet",
    text: "APK'yı indir, aç ve kur. “Bilinmeyen kaynaklara izin ver” derse onayla; kurulunca hesabınla giriş yap.",
  },
  {
    icon: Tv,
    title: "Android TV",
    text: "Aynı APK'yı TV'ye kur. Uygulama büyük ekran modunda açılır; ilk ekranda QR okutarak ya da 6 haneli kodla telefonundaki oturumu TV'ye taşırsın.",
  },
  {
    icon: Monitor,
    title: "iPhone / iPad",
    text: "IPA imzasızdır: Sideloadly veya AltStore ile kendi Apple ID'nle imzala (ücretsiz hesapta imza 7 gün geçerlidir). Yalnızca siteyi kullanacaksan Safari'de Paylaş → “Ana Ekrana Ekle” de yeter.",
  },
  {
    icon: Download,
    title: "Bilgisayar",
    text: "Chrome, Edge veya Brave ile siteyi aç, adres çubuğundaki kurulum simgesine tıkla. Uygulama ayrı pencerede açılır.",
  },
] as const;

export default function DownloadAppPage() {
  return (
    <Page className="gap-4 sm:gap-6">
      <PageHeader
        eyebrow="Uygulama"
        title="SerialAnime'ı indir"
        description="Cihazını seç: aynı hesap, aynı listeler, aynı kaldığın yer. Mağaza hesabı ya da üyelik gerekmez."
      />

      <section aria-label="Cihazlar" className="grid gap-3 sm:grid-cols-2">
        <Panel className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-10 rounded-xl" />
            <div className="min-w-0">
              <p className="text-[0.7rem] font-semibold text-primary">Android</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">Telefon ve tablet</h2>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Native uygulama: akıcı oynatıcı, çevrimdışı hazırlığı ve uygulama içi güncelleme.
          </p>
          <p className="text-xs text-muted-foreground">
            sürüm {APK.version} · {APK.size} · {APK.minAndroid}
          </p>
          <ButtonLink href={APK.href} download icon={Download} className="w-full sm:w-auto">
            APK&apos;yı indir
          </ButtonLink>
        </Panel>

        <Panel className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
              <Tv className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[0.7rem] font-semibold text-primary">Android TV</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">Televizyon</h2>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Kumandayla gezilen büyük ekran arayüzü; telefonla QR eşleştirme.
          </p>
          <p className="text-xs text-muted-foreground">aynı APK · {APK.size}</p>
          <ButtonLink href={APK.href} download variant="secondary" icon={Download} className="w-full sm:w-auto">
            TV için APK indir
          </ButtonLink>
        </Panel>

        <Panel className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-10 rounded-xl" />
            <div className="min-w-0">
              <p className="text-[0.7rem] font-semibold text-primary">iOS</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">iPhone ve iPad</h2>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Android ile aynı ekranlar ve backend. Dosya imzasız olduğu için kurulumdan önce kendi
            Apple ID&apos;nle imzalanır; uygulama içi güncelleme yoktur.
          </p>
          <p className="text-xs text-muted-foreground">
            sürüm {IPA.version} (build {IPA.build}) · {IPA.size} · {IPA.minIos}
          </p>
          <ButtonLink href={IPA.href} download variant="secondary" icon={Download} className="w-full sm:w-auto">
            IPA&apos;yı indir
          </ButtonLink>
        </Panel>

        <Panel className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
              <Monitor className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[0.7rem] font-semibold text-primary">Tarayıcı</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">Bilgisayar</h2>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Siteyi kurulabilir uygulama olarak çalıştır: ayrı pencere, tam ekran, aynı hesap.
          </p>
          <div className="mt-auto flex flex-col gap-2">
            <InstallAppButton />
            <Link
              href="/"
              className="press inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              Siteye dön <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Panel>
      </section>

      <section aria-label="Kurulum notları" className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">Cihazına göre kurulum</h2>
        <ul className="hairline-grid sm:grid-cols-2">
          {PLATFORM_NOTES.map((note) => (
            <li key={note.title} className="flex items-start gap-2.5 p-4">
              <note.icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{note.title}</p>
                <p className="mt-0.5 text-[0.82rem] leading-relaxed text-muted-foreground">{note.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Panel tone="sunken" className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 text-xs leading-relaxed text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
            APK {APK.version} · {APK.updated} · {APK.size} · paket {IPA.bundleId}
          </p>
          <p className="mt-1 break-all font-mono text-[0.68rem] text-foreground/80">SHA-256: {APK.sha256}</p>
          <p className="mt-1.5">
            Mağaza dışı kurulumda Play Protect uyarısı çıkabilir; “Yine de kur” ile devam edebilirsin.
            Uygulama internet bağlantısı ister. Sorun yaşarsan{" "}
            <Link href="/hata-bildir" className="rounded-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              hata bildir
            </Link>
            .
          </p>
        </div>
      </Panel>
    </Page>
  );
}
