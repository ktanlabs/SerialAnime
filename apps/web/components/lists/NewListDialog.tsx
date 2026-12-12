"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ListPlus } from "lucide-react";
import {
  LIST_DESCRIPTION_MAX,
  LIST_NAME_ERROR_MESSAGES,
  LIST_NAME_MAX,
  LIST_VISIBILITY_LABELS,
  buildIdSlug,
  validateListName,
} from "@serialanime/shared";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

const API_ERRORS: Record<string, string> = {
  unauthorized: "Liste oluşturmak için giriş yapmalısın.",
  too_many_lists: "Liste sınırına ulaştın. Yeni liste için önce bir listeyi sil.",
  invalid_visibility: "Görünürlük seçimi geçersiz.",
  list_name_empty: LIST_NAME_ERROR_MESSAGES.empty,
  list_name_too_long: LIST_NAME_ERROR_MESSAGES.too_long,
  list_description_too_long: `Açıklama en fazla ${LIST_DESCRIPTION_MAX} karakter olabilir.`,
};

const FIELD =
  "w-full rounded-control border border-foreground/12 bg-foreground/5 px-3.5 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/25 focus:border-primary";

/**
 * "Yeni liste" penceresi: ad, isteğe bağlı açıklama ve görünürlük.
 * Oluşan liste açılır — boş listenin ilk işi anime eklemek.
 */
export function NewListDialog() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nameLength = Array.from(name).length;
  const descriptionLength = Array.from(description).length;
  const nameProblem = name.trim().length === 0 ? null : validateListName(name);

  function reset() {
    setName("");
    setDescription("");
    setIsPublic(false);
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const checked = validateListName(name);
    if (!checked.ok) {
      setError(LIST_NAME_ERROR_MESSAGES[checked.error]);
      return;
    }
    if (descriptionLength > LIST_DESCRIPTION_MAX) {
      setError(`Açıklama en fazla ${LIST_DESCRIPTION_MAX} karakter olabilir.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: checked.value,
          description: description.trim() || undefined,
          visibility: isPublic ? "public" : "private",
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(API_ERRORS[data.error ?? ""] ?? "Liste oluşturulamadı. Tekrar dene.");
        return;
      }
      const data = (await response.json()) as { id: number; name: string };
      setOpen(false);
      reset();
      toast.show({ title: "Liste oluşturuldu", description: data.name, tone: "success" });
      router.push(`/liste/${buildIdSlug(data.name, data.id)}`);
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonVariants({ size: "default" })}>
        <ListPlus className="size-4" aria-hidden="true" />
        Yeni liste
      </button>

      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) reset();
        }}
        title="Yeni liste"
        hideTitle
        overlayClassName="backdrop-blur-[2px]"
        contentClassName="sheet-popover inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] w-full max-w-md flex-col overflow-y-auto overscroll-contain rounded-t-sheet border border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[27rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-surface sm:p-5 sm:pb-5"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <header className="min-w-0">
            <p className="kicker">Kütüphane</p>
            <h2 className="display-title mt-1.5 text-[1.35rem]">Yeni liste</h2>
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
              Bir başlık ver, istersen herkese açık yap. Anime eklemek için listeyi açtığında arama görünür.
            </p>
          </header>

          <label className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-2 text-xs font-semibold text-muted-foreground">
              Liste adı
              <span className={cn("tabular-nums font-medium", nameLength > LIST_NAME_MAX && "text-destructive")}>
                {nameLength}/{LIST_NAME_MAX}
              </span>
            </span>
            <input
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              maxLength={LIST_NAME_MAX}
              autoFocus
              required
              aria-invalid={nameProblem?.ok === false || undefined}
              placeholder="Örn. Kış 2026 favorileri"
              className={cn(FIELD, "h-12", nameProblem?.ok === false && "border-destructive")}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-2 text-xs font-semibold text-muted-foreground">
              Açıklama <span className="font-medium opacity-70">isteğe bağlı</span>
              <span className={cn("ml-auto tabular-nums font-medium", descriptionLength > LIST_DESCRIPTION_MAX && "text-destructive")}>
                {descriptionLength}/{LIST_DESCRIPTION_MAX}
              </span>
            </span>
            <textarea
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setError(null);
              }}
              rows={3}
              maxLength={LIST_DESCRIPTION_MAX}
              placeholder="Bu liste neyi topluyor?"
              className={cn(FIELD, "resize-y py-2.5 leading-relaxed")}
            />
          </label>

          <div className="flex items-center justify-between gap-3 rounded-control bg-foreground/5 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Herkese açık</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isPublic
                  ? LIST_VISIBILITY_LABELS.public
                  : "Kapalıyken listeyi yalnızca sen görürsün."}
              </p>
            </div>
            <Switch checked={isPublic} onChange={setIsPublic} label="Listeyi herkese açık yap" />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-border/60 bg-card px-4 pb-1 pt-3 sm:static sm:mx-0 sm:border-0 sm:px-0 sm:pb-0 sm:pt-0">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-11 flex-1 rounded-control border border-border bg-card font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={saving || name.trim().length === 0 || descriptionLength > LIST_DESCRIPTION_MAX}
              className="h-11 flex-1 rounded-control bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Oluşturuluyor…" : "Oluştur"}
            </button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
