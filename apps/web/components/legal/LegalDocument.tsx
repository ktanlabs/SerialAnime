import Link from "next/link";
import { ArrowRight, CalendarClock, ListTree, Scale } from "lucide-react";
import { LEGAL_LAST_UPDATED, LEGAL_LINKS } from "@/lib/legal/constants";
import { Badge, PageHeader, Panel, TabsNav } from "@/components/ui/kit";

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

/** Diğer yasal metinlere geçiş: sekme şeridi (mobilde kaydırılır). */
function LegalTabs({ currentHref }: { currentHref: string }) {
  return (
    <TabsNav
      label="Yasal metinler"
      items={LEGAL_LINKS.map((link) => ({
        href: link.href,
        label: link.short,
        active: link.href === currentHref,
      }))}
    />
  );
}

function TableOfContents({ sections }: { sections: LegalSection[] }) {
  return (
    <ol className="flex flex-col gap-1.5 text-sm">
      {sections.map((section, index) => (
        <li key={section.heading}>
          <a
            href={`#bolum-${index + 1}`}
            className="group flex gap-2 rounded-md py-0.5 text-muted-foreground transition-colors hover:text-fg"
          >
            <span className="tabular-nums text-muted-foreground/70 group-hover:text-accent">{String(index + 1).padStart(2, "0")}</span>
            <span className="line-clamp-2">{section.heading}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * Yasal metin düzeni: geniş ekranda içindekiler + metin iki kolon,
 * mobilde katlanır içindekiler ve tek kolon. Uzun metinler 68 karakter
 * satır uzunluğunda kalır, bölümler ince çizgiyle ayrılır.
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
  return (
    <div className={hideHeader ? "flex flex-col gap-5" : "flex flex-col gap-5 py-5"}>
      {hideHeader ? null : (
        <>
          <PageHeader
            eyebrow="Yasal"
            title={doc.title}
            description={
              <span className="inline-flex items-center gap-2">
                <CalendarClock className="size-3.5 text-accent" aria-hidden="true" />
                Son güncelleme: {LEGAL_LAST_UPDATED}
              </span>
            }
            actions={<Badge tone="accent">{doc.sections.length} bölüm</Badge>}
          />

          <LegalTabs currentHref={currentHref} />
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr] lg:gap-10">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          {/* Mobil: yer kaplamayan katlanır içindekiler */}
          <details className="group rounded-[var(--radius-card)] border border-line bg-surface-2/60 p-4 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold">
              <span className="inline-flex items-center gap-2">
                <ListTree className="size-4 text-accent" aria-hidden="true" />
                İçindekiler
              </span>
              <span className="text-xs font-semibold text-muted-foreground group-open:hidden">{doc.sections.length} bölüm</span>
            </summary>
            <div className="mt-3">
              <TableOfContents sections={doc.sections} />
            </div>
          </details>

          <Panel tone="sunken" className="hidden p-4 lg:block">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Scale className="size-3.5" aria-hidden="true" />
              İçindekiler
            </p>
            <div className="mt-3">
              <TableOfContents sections={doc.sections} />
            </div>
          </Panel>
        </aside>

        <article className="flex max-w-[68ch] flex-col gap-6 text-[0.95rem] leading-7">
          <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface-2/50 p-4 text-muted-foreground sm:p-5">
            {doc.intro.map((text, index) => (
              <p key={index}>{text}</p>
            ))}
          </div>

          {doc.sections.map((section, index) => (
            <section
              key={section.heading}
              id={`bolum-${index + 1}`}
              className="flex scroll-mt-24 flex-col gap-2 border-t border-line pt-5"
            >
              <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.35rem]">
                <span className="mr-2 tabular-nums text-accent">{String(index + 1).padStart(2, "0")}</span>
                {section.heading}
              </h2>
              {section.paragraphs?.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
              {section.items ? (
                <ul className="flex flex-col gap-1.5">
                  {section.items.map((item, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {section.after?.map((text, i) => (
                <p key={`a${i}`}>{text}</p>
              ))}
            </section>
          ))}

          <nav aria-label="Diğer yasal metinler" className="mt-2 border-t border-line pt-5">
            <p className="eyebrow">Diğer yasal metinler</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {LEGAL_LINKS.filter((link) => link.href !== currentHref).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-sm font-semibold transition-colors hover:border-line-strong hover:bg-surface-2"
                  >
                    <span className="line-clamp-2">{link.label}</span>
                    <ArrowRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
      </div>
    </div>
  );
}
