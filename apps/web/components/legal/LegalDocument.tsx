import Link from "next/link";
import { ArrowUpRight, CalendarClock, ListTree, ScrollText, ShieldCheck } from "lucide-react";
import { LEGAL_LAST_UPDATED, LEGAL_LINKS } from "@/lib/legal/constants";
import { Page } from "@/components/ui/kit";

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  /** Maddelerden sonra gelen kapanış paragrafı. */
  after?: string[];
}

export interface LegalDoc {
  title: string;
  intro: string[];
  sections: LegalSection[];
}

/** Diğer yasal metinlere geçiş: kaydırılan çip şeridi. */
function LegalTabs({ currentHref }: { currentHref: string }) {
  return (
    <nav aria-label="Yasal metinler" className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
      {LEGAL_LINKS.map((link) => {
        const active = link.href === currentHref;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className="chip h-9 flex-none"
          >
            {link.short}
          </Link>
        );
      })}
    </nav>
  );
}

function TableOfContents({ sections }: { sections: LegalSection[] }) {
  return (
    <ol className="flex flex-col">
      {sections.map((section, index) => (
        <li key={section.heading}>
          <a
            href={`#bolum-${index + 1}`}
            className="group flex gap-2.5 rounded-control py-1.5 text-sm text-muted-foreground outline-none transition-colors hover:bg-secondary/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="w-5 shrink-0 pt-0.5 text-right text-[0.7rem] font-semibold tabular-nums text-muted-foreground/70 group-hover:text-primary">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1 leading-snug">{section.heading}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * Yasal metin düzeni — yeni tema.
 *
 * Üstte tek yüzeyli başlık bandı (etiket, başlık, güncelleme ve okuma süresi).
 * Altında iki kolon: sabit içindekiler ve numaralı bölüm kartları. Metin 68
 * karakter satır uzunluğunda kalır; bölümler kart değil, ince çizgiyle ayrılmış
 * okuma bloklarıdır.
 */
export function LegalDocument({
  doc,
  currentHref,
  hideHeader = false,
}: {
  doc: LegalDoc;
  currentHref: string;
  /** Bir sayfada metin gömülü gösterilecekse başlık ve sekme şeridi atlanır. */
  hideHeader?: boolean;
}) {
  const wordCount = [
    ...doc.intro,
    ...doc.sections.flatMap((section) => [
      section.heading,
      ...(section.paragraphs ?? []),
      ...(section.items ?? []),
      ...(section.after ?? []),
    ]),
  ]
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  const readMinutes = Math.max(1, Math.round(wordCount / 200));

  return (
    <Page className="gap-5 py-5 sm:gap-6 sm:py-8">
      {hideHeader ? null : (
        <header className="relative overflow-hidden rounded-surface border bg-card shadow-surface">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(140deg,color-mix(in_oklab,var(--primary)_16%,var(--card)),transparent_62%)]"
          />
          <div className="relative flex flex-col gap-4 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-item bg-primary/12 px-2 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-primary">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Yasal
              </span>
              <span className="inline-flex h-6 items-center gap-1.5 rounded-item bg-secondary px-2 text-[0.68rem] font-semibold text-muted-foreground">
                <CalendarClock className="size-3.5" aria-hidden="true" />
                {LEGAL_LAST_UPDATED}
              </span>
              <span className="inline-flex h-6 items-center gap-1.5 rounded-item bg-secondary px-2 text-[0.68rem] font-semibold text-muted-foreground">
                <ScrollText className="size-3.5" aria-hidden="true" />
                {doc.sections.length} bölüm · ~{readMinutes} dk
              </span>
            </div>

            <div className="min-w-0">
              <h1 className="font-secondary text-[1.7rem] font-bold leading-[1.08] tracking-[-0.035em] text-balance sm:text-[2.35rem]">
                {doc.title}
              </h1>
              {doc.intro[0] ? (
                <p className="mt-2 max-w-[62ch] text-[0.9rem] leading-relaxed text-muted-foreground text-pretty sm:text-[0.95rem]">
                  {doc.intro[0]}
                </p>
              ) : null}
            </div>

            <LegalTabs currentHref={currentHref} />
          </div>
        </header>
      )}

      <div className="grid gap-5 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:items-start lg:gap-7">
        <aside className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <details className="group rounded-surface border bg-card p-4 shadow-surface lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <ListTree className="size-4 text-primary" aria-hidden="true" />
                İçindekiler
              </span>
              <span className="text-xs font-semibold text-muted-foreground">{doc.sections.length} bölüm</span>
            </summary>
            <div className="mt-3 border-t border-border/60 pt-2">
              <TableOfContents sections={doc.sections} />
            </div>
          </details>

          <div className="hidden flex-col gap-2.5 rounded-surface border bg-card p-3.5 shadow-surface lg:flex">
            <p className="kicker flex items-center gap-1.5">
              <ListTree className="size-3.5 text-primary" aria-hidden="true" />
              İçindekiler
            </p>
            <TableOfContents sections={doc.sections} />
          </div>
        </aside>

        <article className="flex min-w-0 max-w-[66ch] flex-col gap-4 text-[0.925rem] leading-7">
          {doc.intro.length > 0 ? (
            <div className="rounded-surface border bg-card p-4 leading-relaxed text-foreground/85 shadow-surface sm:p-5">
              <div className="flex flex-col gap-2.5">
                {doc.intro.map((text, index) => (
                  <p key={index}>{text}</p>
                ))}
              </div>
            </div>
          ) : null}

          <ol className="flex flex-col gap-3">
            {doc.sections.map((section, index) => (
              <li
                key={section.heading}
                className="rounded-surface border bg-card p-4 shadow-surface scroll-mt-[calc(var(--header-h)+1rem)] sm:p-5"
              >
                <section id={`bolum-${index + 1}`} className="flex scroll-mt-[calc(var(--header-h)+1rem)] flex-col gap-2.5">
                  <header className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-8 shrink-0 place-items-center rounded-item bg-primary/10 text-[0.72rem] font-bold tabular-nums text-primary"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2 className="min-w-0 pt-0.5 font-secondary text-[1.05rem] font-bold leading-snug tracking-tight sm:text-[1.15rem]">
                      {section.heading}
                    </h2>
                  </header>

                  <div className="flex flex-col gap-2.5 pl-0 sm:pl-11">
                    {section.paragraphs?.map((text, i) => (
                      <p key={i}>{text}</p>
                    ))}
                    {section.items ? (
                      <ul className="flex flex-col gap-1.5">
                        {section.items.map((item, i) => (
                          <li key={i} className="flex gap-2.5">
                            <span className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {section.after?.map((text, i) => (
                      <p key={`a${i}`}>{text}</p>
                    ))}
                  </div>
                </section>
              </li>
            ))}
          </ol>

          <nav aria-label="Diğer yasal metinler" className="mt-1 flex flex-col gap-2.5">
            <p className="kicker">Diğer yasal metinler</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {LEGAL_LINKS.filter((link) => link.href !== currentHref).map((link) => (
                <li key={link.href} className="min-w-0">
                  <Link
                    href={link.href}
                    className="group flex h-full items-center justify-between gap-2.5 rounded-surface border bg-card px-3.5 py-3 text-sm font-semibold shadow-surface transition-colors hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="line-clamp-2">{link.label}</span>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
      </div>
    </Page>
  );
}
