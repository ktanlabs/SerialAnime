import type { Metadata } from "next";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";
import { AdultContentSetting } from "@/components/settings/AdultContentSetting";
import { ThemePicker } from "@/components/theme/ThemePicker";

export const metadata: Metadata = { title: "Ayarlar" };

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Ayarlar</h1>

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Görünüm</h2>
        <div className="mt-3">
          <ThemePicker />
        </div>
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">İçerik</h2>
        <div className="mt-3">
          <AdultContentSetting />
        </div>
      </section>

      <PhasePlaceholder
        title="Hesap, gizlilik, oynatıcı ve bildirim ayarları"
        description="Gizli hesap, otomatik intro atlama, otomatik sonraki bölüm, MyAnimeList bağlama ve daha fazlası."
        phase={6}
      />
    </div>
  );
}
