"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Settings2 } from "lucide-react";
import {
  LIST_DESCRIPTION_MAX,
  LIST_NAME_ERROR_MESSAGES,
  LIST_NAME_MAX,
  LIST_VISIBILITY_LABELS,
  buildIdSlug,
  validateListName,
  type ListVisibility,
} from "@serialanime/shared";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

const API_ERRORS: Record<string, string> = {
  unauthorized: "Bu listeyi düzenlemek için giriş yapmalısın.",
  not_found: "Liste artık mevcut değil.",
  invalid_visibility: "Görünürlük seçimi geçersiz.",
  list_name_empty: LIST_NAME_ERROR_MESSAGES.empty,
  list_name_too_long: LIST_NAME_ERROR_MESSAGES.too_long,
  list_description_too_long: `Açıklama en fazla ${LIST_DESCRIPTION_MAX} karakter olabilir.`,
};

const FIELD =
  "w-full rounded-control border border-foreground/12 bg-foreground/5 px-3.5 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/25 focus:border-primary";

interface EditListDialogProps {
  listId: number;
  name: string;
  description: string | null;
  visibility: ListVisibility;
}

/**
 * Liste ayarları: ad, açıklama ve görünürlük `PATCH /api/lists/:id` ile güncellenir;
 * silme `DELETE` ile yapılır ve onay ister. Ad değişince adres de yeni addan üretilir,
 * çünkü listenin bağlantısı adı taşır.
 */
export function EditListDialog({ listId, name, description, visibility }: EditListDialogProps) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [draftDescription, setDraftDescription] = useState(description ?? "");
  const [isPublic, setIsPublic] = useState(visibility === "public");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const nameLength = Array.from(draftName).length;
  const descriptionLength = Array.from(draftDescription).length;
  const nextVisibility: ListVisibility = isPublic ? "public" : "private";
  const changed =
    draftName.trim() !== name ||
    draftDescription.trim() !== (description ?? "").trim() ||
    nextVisibility !== visibility;

  function reset() {
    setDraftName(name);
    setDraftDescription(description ?? "");
    setIsPublic(visibility === "public");
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const checked = validateListName(draftName);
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
      const response = await fetch(`/api/lists/${listId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: checked.value,
          description: draftDescription.trim() || null,
          visibility: nextVisibility,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(API_ERRORS[data.error ?? ""] ?? "Değişiklik kaydedilemedi. Tekrar dene.");
        return;
      }
      setOpen(false);
      toast.show({ title: "Liste güncellendi", description: checked.value, tone: "success" });
      if (checked.value !== name) router.replace(`/liste/${buildIdSlug(checked.value, listId)}`);
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/lists/${listId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(API_ERRORS[data.error ?? ""] ?? "Liste silinemedi. Tekrar dene.");
        setConfirmOpen(false);
        return;
      }
      setConfirmOpen(false);
      setOpen(false);
      toast.show({ title: "Liste silindi", description: name, tone: "success" });
      router.push("/listelerim");
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "h-9 px-3 text-sm")}
      >
        <Settings2 className="size-3.5" aria-hidden="true" />
        Liste ayarları
      </button>

      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) reset();
        }}
        title="Liste ayarları"
        hideTitle
        overlayClassName="backdrop-blur-[2px]"
        contentClassName="sheet-popover inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] w-full max-w-md flex-col overflow-y-auto overscroll-contain rounded-t-sheet border border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[27rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-surface sm:p-5 sm:pb-5"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <header className="min-w-0">
            <p className="kicker">Liste</p>
            <h2 className="display-title mt-1.5 text-[1.35rem]">Liste ayarları</h2>
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
              Adı ve açıklamayı değiştir, listeyi herkese açık yap ya da kaldır.
            </p>
          </header>

          <label className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-2 text-xs font-semibold text-muted-foreground">
              Liste adı
              <span
                className={cn(
                  "ml-auto tabular-nums font-medium",
                  nameLength > LIST_NAME_MAX && "text-destructive",
                )}
              >
                {nameLength}/{LIST_NAME_MAX}
              </span>
            </span>
            <input
              value={draftName}
              onChange={(event) => {
                setDraftName(event.target.value);
                setError(null);
              }}
              maxLength={LIST_NAME_MAX}
              required
              className={cn(FIELD, "h-12")}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-2 text-xs font-semibold text-muted-foreground">
              Açıklama <span className="font-medium opacity-70">isteğe bağlı</span>
              <span
                className={cn(
                  "ml-auto tabular-nums font-medium",
                  descriptionLength > LIST_DESCRIPTION_MAX && "text-destructive",
                )}
              >
                {descriptionLength}/{LIST_DESCRIPTION_MAX}
              </span>
            </span>
            <textarea
              value={draftDescription}
              onChange={(event) => {
                setDraftDescription(event.target.value);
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
            <Switch
              checked={isPublic}
              onChange={(next) => {
                setIsPublic(next);
                setError(null);
              }}
              label="Listeyi herkese açık yap"
            />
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
              disabled={
                saving ||
                !changed ||
                draftName.trim().length === 0 ||
                descriptionLength > LIST_DESCRIPTION_MAX
              }
              className="h-11 flex-1 rounded-control bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>

          <div className="mt-1 flex flex-col gap-2 border-t border-border/60 pt-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Listeyi silmek geri alınamaz; içindeki anime kayıtları kütüphanenden silinmez.
            </p>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={deleting}
              className="h-11 w-full rounded-control bg-destructive/10 font-semibold text-destructive transition-colors hover:bg-destructive/15 disabled:opacity-60"
            >
              Listeyi sil
            </button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Liste silinsin mi?"
        description={`“${name}” listesi ve içindeki anime sırası kalıcı olarak silinecek.`}
        confirmLabel="Listeyi sil"
        pending={deleting}
        onConfirm={() => void remove()}
      />
    </>
  );
}
