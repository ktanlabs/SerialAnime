import Link from "next/link";
import { ArrowRight, Scale } from "lucide-react";
import { LEGAL_LAST_UPDATED, LEGAL_LINKS } from "@/lib/legal/constants";
import { PageHeader, Panel } from "@/components/ui/kit";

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

/**
 * Yasal metin düzeni: geniş ekranda içindekiler + metin iki kolon,
 * mobilde tek kolon. Uzun metinler 68 karakter satır uzunluğunda kalır.
 */
export function LegalDocument({ doc, currentHref }: { doc: LegalDoc; currentHref: string }) {
  return (
    <div className="flex flex-col gap-6 py-5">
      <PageHeader
        eyebrow="Yasal"
        title={doc.title}
        description={<span className="text-xs">Son güncelleme: {LEGAL_LAST_UPDATED}</span>}
      />

      <div className="grid gap-6 lg:grid-cols-[15rem_1fr] lg:gap-10">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Panel tone="sunken" className="p-4">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
              <Scale className="size-3.5" aria-hidden="true" />
              İçindekiler
            </p>
            <ol className="mt-3 flex flex-col gap-1.5 text-sm">
              {doc.sections.map((section, index) => (
                <li key={section.heading}>
                  <a
                    href={`#bolum-${index + 1}`}
                    className="flex gap-2 rounded-md py-0.5 text-muted transition-colors hover:text-fg"
                  >
                    <span className="tabular-nums text-muted/70">{String(index + 1).padStart(2, "0")}</span>
                    <span className="line-clamp-2">{section.heading}</span>
                  </a>
                </li>
              ))}
            </ol>
          </Panel>
        </aside>

        <article className="flex max-w-[68ch] flex-col gap-5 text-[0.95rem] leading-7">
          {doc.intro.map((text, index) => (
            <p key={index} className="text-muted">
              {text}
            </p>
          ))}

          {doc.sections.map((section, index) => (
            <section key={section.heading} id={`bolum-${index + 1}`} className="flex scroll-mt-24 flex-col gap-2">
              <h2 className="mt-2 font-display text-xl font-bold tracking-tight">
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

          <nav aria-label="Diğer yasal metinler" className="mt-4 border-t border-line pt-5">
            <p className="text-sm font-bold">Diğer yasal metinler</p>
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {LEGAL_LINKS.filter((link) => link.href !== currentHref).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                  >
                    {link.label}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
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
