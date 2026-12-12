"use client";

import { useState } from "react";
import { Check, Download } from "lucide-react";
import type { EditableListItem } from "@/components/lists/ListItemRow";

interface ListExportButtonProps {
  name: string;
  description: string | null;
  /** Liste sayfasının site içi yolu; dosyanın altındaki kaynak bağlantısı için. */
  path: string;
  /** Ekrandaki sıra ve notlar: dışa aktarma gördüğünü yazar, sunucudaki eski hâli değil. */
  items: EditableListItem[];
}

const MARKDOWN_TYPE = "text/markdown;charset=utf-8";

/** Dosya adı: Türkçe harfler sadeleşir, boşluklar tireye döner. */
function slugify(value: string): string {
  const ascii = value
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const slug = ascii.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug.slice(0, 60) || "liste";
}

/** Not tek satıra indirilir: satır sonları Markdown listesinin girintisini bozar. */
function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function buildMarkdown({
  name,
  description,
  items,
  origin,
  sourceUrl,
}: {
  name: string;
  description: string | null;
  items: EditableListItem[];
  origin: string;
  sourceUrl: string;
}): string {
  const lines: string[] = [`# ${oneLine(name)}`, ""];

  if (description?.trim()) {
    lines.push(...description.trim().split(/\r?\n/).map(oneLine), "");
  }

  lines.push(`${items.length} anime · SerialAnime`, "");

  items.forEach((item, index) => {
    lines.push(`${index + 1}. [${oneLine(item.title)}](${origin}/anime/${item.slug})`);
    if (item.note?.trim()) lines.push(`   - Not: ${oneLine(item.note)}`);
  });

  lines.push("", `Liste: ${sourceUrl}`, "");
  return lines.join("\n");
}

/**
 * Listeyi Markdown olarak indirir: sıra, başlıklar ve notlar korunur, bağlantılar tam adrestir.
 *
 * Dosya tarayıcıda üretilir (Blob); sunucuya bir istek gitmez, indirme çevrimdışı da çalışır.
 */
export function ListExportButton({ name, description, path, items }: ListExportButtonProps) {
  const [done, setDone] = useState(false);

  function download() {
    const markdown = buildMarkdown({
      name,
      description,
      items,
      sourceUrl: new URL(path, window.location.origin).toString(),
      origin: window.location.origin,
    });

    const blob = new Blob([markdown], { type: MARKDOWN_TYPE });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugify(name)}-serialanime.md`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    // Devir iptali indirmeyi bazı tarayıcılarda kesiyor; bir sonraki göreve bırak.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setDone(true);
    window.setTimeout(() => setDone(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={download}
      aria-label={`${name} listesini Markdown olarak indir`}
      className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control px-3 text-xs font-semibold text-muted-foreground ring-1 ring-foreground/10 transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {done ? <Check className="size-3.5" aria-hidden="true" /> : <Download className="size-3.5" aria-hidden="true" />}
      {done ? "İndirildi" : "Dışa aktar"}
    </button>
  );
}
