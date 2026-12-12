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
import { ButtonLink, Page } from "@/components/ui/kit";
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

/**
 * İndirme sayfası — tek karar, dört cihaz.
 *
 * Üstte geniş bir indirme bandı: sürüm, boyut ve tarih tek bakışta. Altında
 * cihaz kartları; her kart kendi eylemini taşır. Kurulum notları numaralı
 * ızgarada, künye en altta gömük yüzeyde durur.
 */
export default function DownloadAppPage() {
  return (
    <Page width="wide" className="gap-5 py-5 sm:gap-6 sm:py-8">
      <section
        aria-label="İndirme"
        className="relative isolate overflow-hidden rounded-surface border bg-card shadow-surface"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(125deg,color-mix(in_oklab,var(--primary)_20%,var(--card)),transparent_62%)]"
        />
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-center lg:p-8">
          <div className="flex min-w-0 flex-col gap-4">
            <p className="kicker">Uygulama</p>
            <h1 className="max-w-[20ch] font-secondary text-[1.9rem] font-bold leading-[1.05] tracking-[-0.04em] text-balance sm:text-[2.75rem]">
              SerialAnime cebinde
            </h1>
            <p className="max-w-[56ch] text-[0.925rem] leading-relaxed text-muted-foreground sm:text-[1rem]">
              Cihazını seç: aynı hesap, aynı listeler, aynı kaldığın yer. Mağaza hesabı ya da üyelik gerekmez.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href={APK.href} download icon={Download} size="lg">
                Android APK indir
              </ButtonLink>
              <ButtonLink href={IPA.href} download variant="secondary" icon={Download} size="lg">
                iOS IPA indir
              </ButtonLink>
            </div>

            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.72rem] font-medium text-muted-foreground">
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
                Sürüm {APK.version}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
                {APK.size}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
                {APK.updated}
              </li>
            </ul>
          </div>

          <div className="relative hidden justify-center lg:flex" aria-hidden="true">
            <span className="absolute size-44 rounded-full border border-primary/20" />
            <span className="absolute size-60 rounded-full border border-primary/10" />
            <span className="relative grid size-28 place-items-center rounded-surface border bg-background/80 shadow-float backdrop-blur">
              <BrandMark className="size-16 rounded-control" />
            </span>
          </div>
        </div>
      </section>

      <section aria-label="Cihazlar" className="grid gap-3 sm:grid-cols-2">
        <article className="flex flex-col gap-3 rounded-surface border bg-card p-4 shadow-surface sm:p-5">
          <header className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary/10 text-primary" aria-hidden="true">
              <Smartphone className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-primary">Android</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">Telefon ve tablet</h2>
            </div>
          </header>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Native uygulama: akıcı oynatıcı, çevrimdışı hazırlığı ve uygulama içi güncelleme.
          </p>
          <p className="text-xs text-muted-foreground">
            sürüm {APK.version} · {APK.size} · {APK.minAndroid}
          </p>
          <ButtonLink href={APK.href} download icon={Download} className="mt-auto w-full sm:w-auto">
            APK&apos;yı indir
          </ButtonLink>
        </article>

        <article className="flex flex-col gap-3 rounded-surface border bg-card p-4 shadow-surface sm:p-5">
          <header className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary/10 text-primary" aria-hidden="true">
              <Tv className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-primary">Android TV</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">Televizyon</h2>
            </div>
          </header>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Kumandayla gezilen büyük ekran arayüzü; telefonla QR eşleştirme.
          </p>
          <p className="text-xs text-muted-foreground">aynı APK · {APK.size}</p>
          <ButtonLink href={APK.href} download variant="secondary" icon={Download} className="mt-auto w-full sm:w-auto">
            TV için APK indir
          </ButtonLink>
        </article>

        <article className="flex flex-col gap-3 rounded-surface border bg-card p-4 shadow-surface sm:p-5">
          <header className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-secondary text-foreground" aria-hidden="true">
              <BrandMark className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-primary">iOS</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">iPhone ve iPad</h2>
            </div>
          </header>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Android ile aynı ekranlar ve backend. Dosya imzasız olduğu için kurulumdan önce kendi Apple ID&apos;nle
            imzalanır; uygulama içi güncelleme yoktur.
          </p>
          <p className="text-xs text-muted-foreground">
            sürüm {IPA.version} (build {IPA.build}) · {IPA.size} · {IPA.minIos}
          </p>
          <ButtonLink href={IPA.href} download variant="secondary" icon={Download} className="mt-auto w-full sm:w-auto">
            IPA&apos;yı indir
          </ButtonLink>
        </article>

        <article className="flex flex-col gap-3 rounded-surface border bg-card p-4 shadow-surface sm:p-5">
          <header className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary/10 text-primary" aria-hidden="true">
              <Monitor className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-primary">Tarayıcı</p>
              <h2 className="text-base font-semibold tracking-[-0.02em]">Bilgisayar</h2>
            </div>
          </header>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Siteyi kurulabilir uygulama olarak çalıştır: ayrı pencere, tam ekran, aynı hesap.
          </p>
          <div className="mt-auto flex flex-col gap-2">
            <InstallAppButton />
            <Link
              href="/"
              className="press inline-flex h-9 items-center justify-center gap-1.5 rounded-control text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              Siteye dön <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </section>

      <section aria-labelledby="kurulum" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="kurulum" className="screen-head">
            Cihazına göre kurulum
          </h2>
          <span className="text-xs text-muted-foreground">4 adım</span>
        </div>
        <ol className="grid gap-2.5 sm:grid-cols-2">
          {PLATFORM_NOTES.map((note, index) => (
            <li key={note.title} className="flex gap-3 rounded-surface border bg-card p-4 shadow-surface">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-control bg-secondary text-muted-foreground"
                aria-hidden="true"
              >
                <note.icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="flex items-baseline gap-2 text-sm font-semibold">
                  <span className="text-[0.68rem] font-bold tabular-nums text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {note.title}
                </p>
                <p className="mt-1 text-[0.82rem] leading-relaxed text-muted-foreground">{note.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-label="Paket bilgisi"
        className="flex items-start gap-2.5 rounded-surface border border-border bg-secondary/60 p-4"
      >
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 text-xs leading-relaxed text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
            APK {APK.version} · {APK.updated} · {APK.size} · paket {IPA.bundleId}
          </p>
          <p className="mt-1 break-all font-mono text-[0.68rem] text-foreground/80">SHA-256: {APK.sha256}</p>
          <p className="mt-1.5">
            Mağaza dışı kurulumda Play Protect uyarısı çıkabilir; “Yine de kur” ile devam edebilirsin. Uygulama
            internet bağlantısı ister. Sorun yaşarsan{" "}
            <Link
              href="/hata-bildir"
              className="rounded-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              hata bildir
            </Link>
            .
          </p>
        </div>
      </section>
    </Page>
  );
}
