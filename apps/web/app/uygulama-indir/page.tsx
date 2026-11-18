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
  WifiOff,
} from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { ButtonLink, PageHeader, Panel } from "@/components/ui/kit";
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

const STEPS = [
  {
    icon: Smartphone,
    title: "iPhone / iPad",
    steps: [
      "Yukarıdaki “IPA'yı indir” düğmesine dokun.",
      "Sideloadly veya AltStore ile dosyayı kendi Apple ID'nle imzala.",
      "Yalnızca siteyi kullanacaksan Safari'de Paylaş → “Ana Ekrana Ekle” de yeter.",
    ],
  },
  {
    icon: Download,
    title: "Android (APK)",
    steps: [
      "Yukarıdaki “APK'yı indir” düğmesine dokun.",
      "İndirilen dosyayı aç; “Bilinmeyen kaynaklara izin ver” derse onayla.",
      "Kurulunca uygulamayı aç, hesabınla giriş yap.",
    ],
  },
  {
    icon: Tv,
    title: "Android TV",
    steps: [
      "Aynı APK dosyasını TV'ye indir (tarayıcı) ya da USB bellekten tak.",
      "Bir dosya yöneticisiyle APK'yı açıp kurulumu onayla.",
      "Uygulama TV'de kendiliğinden büyük ekran modunda açılır: kumandayla gezilen raflar ve ilk ekranda QR eşleştirme.",
      "QR'ı telefonunla okut ya da ekrandaki 6 haneli kodu gir; TV telefonundaki oturumla giriş yapar.",
    ],
  },
  {
    icon: Monitor,
    title: "Bilgisayar",
    steps: [
      "Chrome, Edge veya Brave ile siteyi aç.",
      "Adres çubuğunun sağındaki kurulum simgesine tıkla.",
      "“Yükle”yi onayla; uygulama ayrı pencerede açılır.",
    ],
  },
] as const;

/**
 * APK künyesi tek yerden gelir (`lib/app/release.ts`): uygulamanın güncelleme denetimi de aynı
 * kaydı okur, böylece sitedeki bağlantı ile uygulamanın gördüğü sürüm ayrışmaz.
 */
const APK = {
  href: ANDROID_RELEASE.apkPath,
  version: ANDROID_RELEASE.versionName,
  size: formatReleaseSize(ANDROID_RELEASE.sizeBytes),
  updated: formatReleaseDate(ANDROID_RELEASE.publishedAt),
  minAndroid: ANDROID_RELEASE.minAndroid,
  sha256: ANDROID_RELEASE.sha256,
  notes: ANDROID_RELEASE.notes,
} as const;

/**
 * iOS künyesi de tek yerden gelir (`lib/app/release.ts`). IPA imzasız olduğu için kurulum
 * Sideloadly/AltStore ile kullanıcının kendi Apple ID'siyle yapılır ve iOS'ta uygulama içi
 * güncelleme yoktur.
 */
const IPA = {
  href: IOS_RELEASE.ipaPath,
  version: IOS_RELEASE.versionName,
  build: IOS_RELEASE.buildNumber,
  size: formatReleaseSize(IOS_RELEASE.sizeBytes),
  updated: formatReleaseDate(IOS_RELEASE.publishedAt),
  minIos: IOS_RELEASE.minIos,
  sha256: IOS_RELEASE.sha256,
  bundleId: IOS_RELEASE.bundleId,
} as const;

const IOS_NOTES = [
  "Dosya imzasızdır: Sideloadly veya AltStore ile kendi Apple ID'nle imzalayıp kur (ücretsiz hesapla imza 7 gün geçerli).",
  "iOS'ta uygulama içi güncelleme yoktur: yeni sürüm bu sayfadan yeniden indirilip imzalanır; uygulama yeni sürümü duyurup bu sayfayı açar.",
  "iOS yapısı Android sürümüyle aynı kodla çalışır: aynı hesap, aynı listeler, aynı kaldığın yer.",
] as const;

const NATIVE_FEATURES = [
  "ExoPlayer ile native oynatma: sarma, hız, altyazı ve kaynak seçimi sitenin köprüsüyle aynı.",
  "Aynı hesap, aynı listeler, aynı kaldığın yer.",
  "Uygulama içi güncelleme: bu sayfada yeni sürüm yayınlandığında kurulu uygulama haber verir.",
  "Tek APK telefonda ve Android TV'de çalışır; TV'de kendiliğinden büyük ekran modu açılır, ilk ekranda QR ile eşleştirme yapılır.",
] as const;

const BENEFITS = [
  "Tam ekran: tarayıcı çubukları olmadan, uygulama gibi.",
  "Ana ekranda kendi simgesiyle tek dokunuşta açılır.",
  "Bildirimler ve kaldığın yer cihazlar arasında aynı.",
  "Ayrı mağaza hesabı, güncelleme beklemesi yok: site güncellenince uygulama da güncellenir.",
] as const;

export default function DownloadAppPage() {
  return (
    <div className="flex flex-col gap-5 py-5 sm:gap-6 sm:py-7">
      <PageHeader
        eyebrow="Uygulama"
        title="SerialAnime'ı indir"
        description="Android'de APK'yı indirip kur, Android TV'de aynı dosyayı kullan; iPhone ve bilgisayarda ana ekrana ekle. Mağaza hesabı gerekmez."
      />

      <Panel className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-accent-soft blur-3xl"
        />
        <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <BrandMark className="size-16 rounded-2xl shadow-sm sm:size-20" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-primary">Android uygulaması · APK</p>
            <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
              Doğrudan telefona kur, mağaza beklemeden
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Native Android uygulaması: aynı hesap, aynı veri, daha akıcı bir oynatıcı. Dosyayı
              indir, aç, kur. Android TV&apos;de aynı APK kumandayla çalışır.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ButtonLink href={APK.href} download icon={Download} size="md">
                APK&apos;yı indir · {APK.size}
              </ButtonLink>
              <span className="text-xs text-muted-foreground">
                sürüm {APK.version} · {APK.minAndroid}
              </span>
            </div>
            <ul className="mt-3 flex flex-col gap-1.5">
              {NATIVE_FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Panel>

      <Panel className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-accent-soft blur-3xl"
        />
        <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <BrandMark className="size-16 rounded-2xl shadow-sm sm:size-20" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-primary">iPhone / iPad · imzasız IPA</p>
            <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
              iOS sürümü, App Store beklemeden
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Android uygulamasıyla aynı ekranlar, aynı tema ve aynı backend. Dosya Apple tarafından
              imzalanmadığı için kurulumdan önce kendi Apple ID&apos;nle imzalanması gerekir.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ButtonLink href={IPA.href} download icon={Download} size="md">
                IPA&apos;yı indir · {IPA.size}
              </ButtonLink>
              <span className="text-xs text-muted-foreground">
                sürüm {IPA.version} (build {IPA.build}) · {IPA.minIos}
              </span>
            </div>
            <ul className="mt-3 flex flex-col gap-1.5">
              {IOS_NOTES.map((note) => (
                <li key={note} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{note}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
              {IPA.size} · {IPA.updated} · paket {IPA.bundleId} · SHA-256:{" "}
              <span className="break-all font-mono text-[0.68rem] text-foreground">
                {IPA.sha256}
              </span>
            </p>
          </div>
        </div>
      </Panel>

      <Panel className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-accent-soft blur-3xl"
        />
        <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <BrandMark className="size-16 rounded-2xl shadow-sm sm:size-20" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-primary">Tarayıcı uygulaması</p>
            <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
              Aynı hesap, tam ekran deneyim
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Sitenin tamamı kurulabilir bir uygulama olarak çalışır. Giriş yaptığın hesap,
              listelerin ve kaldığın yer aynen devam eder.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <InstallAppButton />
              <ButtonLink href="/" variant="secondary" size="md" icon={ArrowRight}>
                Siteye dön
              </ButtonLink>
            </div>
          </div>
        </div>
      </Panel>

      <section aria-label="Neden uygulama" className="grid gap-2 sm:grid-cols-2">
        {BENEFITS.map((benefit) => (
          <div
            key={benefit}
            className="flex items-start gap-2.5 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <p className="text-sm leading-relaxed">{benefit}</p>
          </div>
        ))}
      </section>

      <section aria-label="Kurulum adımları" className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">Cihazına göre kurulum</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((device) => (
            <Panel key={device.title} className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <device.icon className="size-4 text-primary" aria-hidden="true" />
                {device.title}
              </p>
              <ol className="flex flex-col gap-2 text-sm text-muted-foreground">
                {device.steps.map((step, index) => (
                  <li key={step} className="flex gap-2">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[0.68rem] font-bold text-foreground">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          ))}
        </div>
      </section>

      <Panel className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 text-xs leading-relaxed text-muted-foreground">
          <p>
            İndirdiğin dosya {APK.version} sürümü ({APK.updated}, {APK.size}). Bütünlüğünü
            doğrulamak istersen SHA-256:
          </p>
          <p className="mt-1 break-all font-mono text-[0.68rem] text-foreground">{APK.sha256}</p>
          <p className="mt-1">
            APK yan yükleme (sideload) için imzalanmıştır; mağaza dışı kurulumda Play Protect
            uyarısı çıkabilir, “Yine de kur” ile devam edebilirsin.
          </p>
        </div>
      </Panel>

      <Panel className="flex items-start gap-2.5">
        <WifiOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Uygulama internet bağlantısı ister; yalnızca uygulama kabuğu önbellekte tutulur. Tarayıcı
          uygulaması site ile birlikte güncellenir; APK ise yeni sürüm yayınlandığında bu sayfadan
          yeniden indirilir. Sorun yaşarsan{" "}
          <Link href="/hata-bildir" className="font-medium text-primary hover:underline">
            hata bildir
          </Link>
          .
        </p>
      </Panel>
    </div>
  );
}
