import Link from "next/link";
import { LEGAL_LAST_UPDATED, LEGAL_LINKS } from "@/lib/legal/constants";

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

/** Yasal metin düzeni: numaralı başlıklar, paragraflar, maddeler ve diğer yasal sayfalara bağlantılar. */
export function LegalDocument({ doc, currentHref }: { doc: LegalDoc; currentHref: string }) {
  return (
    <article className="flex flex-col gap-4 py-5 leading-7">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold tracking-tight">{doc.title}</h1>
        <p className="text-xs text-muted">Son güncelleme: {LEGAL_LAST_UPDATED}</p>
      </header>

      {doc.intro.map((text, index) => (
        <p key={index}>{text}</p>
      ))}

      {doc.sections.map((section, index) => (
        <section key={section.heading} className="flex flex-col gap-2">
          <h2 className="mt-2 font-display text-xl font-semibold">
            {index + 1}. {section.heading}
          </h2>
          {section.paragraphs?.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
          {section.items ? (
            <ul className="list-disc space-y-1 pl-6">
              {section.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : null}
          {section.after?.map((text, i) => (
            <p key={`a${i}`}>{text}</p>
          ))}
        </section>
      ))}

      <nav aria-label="Diğer yasal metinler" className="mt-4 border-t border-line pt-4">
        <p className="text-sm font-semibold">Diğer yasal metinler</p>
        <ul className="mt-2 flex flex-col gap-1 text-sm">
          {LEGAL_LINKS.filter((link) => link.href !== currentHref).map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="text-accent underline">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}
