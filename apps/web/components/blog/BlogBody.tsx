import Link from "next/link";
import { parseMarkdown, type Inline } from "@serialanime/shared";

function Inlines({ inlines }: { inlines: Inline[] }) {
  return (
    <>
      {inlines.map((item, index) => {
        switch (item.type) {
          case "bold":
            return <strong key={index}>{item.text}</strong>;
          case "italic":
            return <em key={index}>{item.text}</em>;
          case "link":
            return item.href.startsWith("/") ? (
              <Link key={index} href={item.href} className="font-semibold text-accent underline">
                {item.text}
              </Link>
            ) : (
              <a key={index} href={item.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline">
                {item.text}
              </a>
            );
          default:
            return <span key={index}>{item.text}</span>;
        }
      })}
    </>
  );
}

/** Blog gövdesini güvenli biçimde basar: Markdown alt kümesi AST'ye çevrilir, React ile kaçışlanarak render edilir. */
export function BlogBody({ source }: { source: string }) {
  const blocks = parseMarkdown(source);
  return (
    <div className="flex flex-col gap-4 leading-7">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return block.level === 2 ? (
              <h2 key={index} className="mt-4 font-display text-2xl font-bold tracking-tight">
                <Inlines inlines={block.inlines} />
              </h2>
            ) : (
              <h3 key={index} className="mt-2 font-display text-xl font-semibold">
                <Inlines inlines={block.inlines} />
              </h3>
            );
          case "list":
            return (
              <ul key={index} className="list-disc space-y-1 pl-6">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <Inlines inlines={item} />
                  </li>
                ))}
              </ul>
            );
          case "quote":
            return (
              <blockquote key={index} className="border-l-4 border-accent pl-4 text-muted-foreground">
                <Inlines inlines={block.inlines} />
              </blockquote>
            );
          default:
            return (
              <p key={index}>
                <Inlines inlines={block.inlines} />
              </p>
            );
        }
      })}
    </div>
  );
}
