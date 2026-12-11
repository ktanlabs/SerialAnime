"use client";

import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { BannerPicker } from "@/components/profile/BannerPicker";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

interface ProfileBasicsProps {
  initialBio: string | null;
  bannerKey: string;
}

/**
 * Profil ayarlarının market dışı kısmı: durum cümlesi ve varsayılan banner.
 * Kozmetikler kapalıyken tek düzenleme yüzeyi burasıdır.
 */
export function ProfileBasics({ initialBio, bannerKey }: ProfileBasicsProps) {
  const [bio, setBio] = useState(initialBio ?? "");
  const [savedBio, setSavedBio] = useState(initialBio ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dirty = bio.trim() !== savedBio.trim();

  async function saveBio() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/profile/bio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio }),
      });
      const data = (await response.json().catch(() => null)) as { bio?: string | null } | null;
      if (!response.ok) throw new Error();
      setSavedBio(data?.bio ?? "");
      setBio(data?.bio ?? "");
      setNotice("Durum güncellendi.");
    } catch {
      setError("Durum kaydedilemedi. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div>
        <h3 className="text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">Profil kapağı</h3>
        <p className="mt-1 text-xs text-muted-foreground">Bir renk seç ya da istediğin animenin kapağını ara.</p>
        <div className="mt-2">
          <BannerPicker initialValue={bannerKey} />
        </div>
      </div>

      <div className="border-t border-border pt-6">
        <label htmlFor="profile-status" className="text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          Durum
        </label>
        <textarea
          id="profile-status"
          value={bio}
          onChange={(event) => setBio(event.target.value.slice(0, 160))}
          rows={3}
          placeholder="Profilinde görünecek kısa bir cümle"
          className="mt-2 w-full resize-none rounded-md bg-muted/50 px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground ring-1 ring-transparent focus:bg-muted/70 focus:ring-primary"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">{bio.length}/160</span>
          <button
            type="button"
            onClick={() => void saveBio()}
            disabled={!dirty || saving}
            className={cn(buttonVariants({ size: "default" }), "disabled:opacity-40")}
          >
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            Kaydet
          </button>
        </div>
        {notice ? (
          <p role="status" className="mt-2 text-sm font-semibold text-success">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
