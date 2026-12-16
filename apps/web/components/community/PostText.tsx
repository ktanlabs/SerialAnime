import Link from "next/link";
import type { ReactNode } from "react";

const TOKEN = /(#[\p{L}\p{N}_]{2,30}|@[a-zA-Z0-9_]{3,20}|https?:\/\/[^\s]+)/gu;

/**
 * Gönderi metnini etkileşimli parçalara ayırır: #etiket → etiket akışı, @ad → profil, bağlantı → dış site.
 * Satır sonları korunur; metin her zaman düz metin olarak render edilir (HTML enjeksiyonu yoktur).
 */
export function PostText({ body, className }: { body: string; className?: string }) {
  const parts: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of body.matchAll(TOKEN)) {
    const token = match[0];
    const index = match.index ?? 0;
    if (index > lastIndex) parts.push(body.slice(lastIndex, index));

    if (token.startsWith("#")) {
      parts.push(
        <Link
          key={`${index}-tag`}
          href={`/topluluk/etiket/${encodeURIComponent(token.slice(1).toLowerCase())}`}
          className="text-primary hover:underline"
        >
          {token}
        </Link>,
      );
    } else if (token.startsWith("@")) {
      parts.push(
        <Link key={`${index}-mention`} href={`/u/${token.slice(1).toLowerCase()}`} className="text-primary hover:underline">
          {token}
        </Link>,
      );
    } else {
      let label = "Bağlantı";
      try {
        label = new URL(token).hostname.replace(/^www\./, "");
      } catch {
        label = "Bağlantı";
      }
      parts.push(
        <a
          key={`${index}-url`}
          href={token}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          className="text-primary hover:underline"
        >
          {label}
        </a>,
      );
    }
    lastIndex = index + token.length;
  }
  if (lastIndex < body.length) parts.push(body.slice(lastIndex));

  return <p className={className ?? "whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed"}>{parts}</p>;
}
