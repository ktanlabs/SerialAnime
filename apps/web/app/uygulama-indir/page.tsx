import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Download, Monitor, ShieldCheck, Smartphone, Tv, WifiOff } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { ButtonLink, PageHeader, Panel } from "@/components/ui/kit";
import { SITE_NAME } from "@/lib/core/site";

export const metadata: Metadata = {
  title: "Uygulamayı indir",
  description: `${SITE_NAME}'ı indir: Android APK'sı (telefon ve Android TV) ya da tarayıcı uygulaması.`,
};

const STEPS = [
  {
    icon: Smartphone,
    title: "iPhone / iPad",
    steps: [
      "Safari ile serialanime adresini aç.",
      "Alt çubuktaki Paylaş düğmesine dokun.",
      "“Ana Ekrana Ekle”yi seç, adı onayla.",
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
      "Uygulama TV ana ekranında kendi afişiyle görünür; kumandayla gezilir.",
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
 * Android APK'sı depodaki statik dosyadan servis edilir (`public/downloads`). Yeni sürüm
 * yüklerken dosya adını ve aşağıdaki künyeyi birlikte güncelle.
 */
const APK = {
  href: "/downloads/SerialAnime-1.0.0.apk",
  version: "1.0.0",
  size: "48 MB",
  updated: "17 Kasım 2026",
  minAndroid: "Android 7.0+",
} as const;

const NATIVE_FEATURES = [
  "ExoPlayer ile native oynatma: sarma, hız, altyazı ve kaynak seçimi sitenin köprüsüyle aynı.",
  "Aynı hesap, aynı listeler, aynı kaldığın yer.",
  "Tek APK telefonda ve Android TV'de çalışır; TV'de kumandayla gezilir.",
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
              Native Android uygulaması: aynı hesap, aynı veri, daha akıcı bir oynatıcı. Dosyayı indir,
              aç, kur. Android TV&apos;de aynı APK kumandayla çalışır.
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
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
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
            <p className="text-sm font-semibold text-primary">Tarayıcı uygulaması</p>
            <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
              Aynı hesap, tam ekran deneyim
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Sitenin tamamı kurulabilir bir uygulama olarak çalışır. Giriş yaptığın hesap, listelerin ve
              kaldığın yer aynen devam eder.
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
          <div key={benefit} className="flex items-start gap-2.5 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10">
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
          <p className="mt-1 break-all font-mono text-[0.68rem] text-foreground">
            96dcdcc9adef8afe99b0627842296ff39f4cbf5722b77b002688aa7b653fbe99
          </p>
          <p className="mt-1">
            APK yan yükleme (sideload) için imzalanmıştır; mağaza dışı kurulumda Play Protect uyarısı
            çıkabilir, “Yine de kur” ile devam edebilirsin.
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
