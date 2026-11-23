"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Loader2, Search, UserRound } from "lucide-react";

interface UserHit {
  username: string;
  name: string;
  image: string | null;
}

/**
 * Yeni sohbet: kişi adı ya da kullanıcı adıyla arama.
 *
 * Sorgu 250 ms sonra gönderilir, önceki istek iptal edilir. Görünen durum sorgudan
 * türetilir (`ready` yalnızca sonuç, aranan metnin kendisine aitse) — böylece effect
 * içinde senkron durum yazımı olmaz ve eski sonuç yeni sorgunun altında görünmez.
 */
export function NewMessageSearch() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; hits: UserHit[] } | null>(null);
  const [errorQuery, setErrorQuery] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 2) {
      abortRef.current?.abort();
      return;
    }

    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    const timer = window.setTimeout(() => {
      fetch(`/api/search?type=users&q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
        cache: "no-store",
      })
        .then((response) => {
          if (!response.ok) throw new Error();
          return response.json() as Promise<{ results?: UserHit[] }>;
        })
        .then((data) => setResult({ query: trimmed, hits: data.results ?? [] }))
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setErrorQuery(trimmed);
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const ready = result !== null && result.query === trimmed;
  const failed = errorQuery === trimmed;

  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">Kişi ara</span>
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Kullanıcı adı ya da isim yaz"
          enterKeyHint="search"
          className="h-12 w-full rounded-full bg-card pl-11 pr-4 text-base ring-1 ring-foreground/10 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div aria-live="polite" className="min-h-[10rem]">
        {trimmed.length < 2 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card/40 px-5 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
              <UserRound className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold">Sohbet etmek istediğin kişiyi bul</p>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              En az iki harf yaz. Profil sayfasındaki “Mesaj” düğmesi de doğrudan sohbeti açar.
            </p>
          </div>
        ) : failed ? (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
            Arama yapılamadı. Bağlantını kontrol edip tekrar dene.
          </p>
        ) : !ready ? (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Aranıyor…
          </p>
        ) : result.hits.length === 0 ? (
          <p className="rounded-xl bg-muted/40 px-3.5 py-4 text-sm text-muted-foreground">
            “{trimmed}” ile eşleşen kullanıcı yok. Kullanıcı adını tam yazmayı dene.
          </p>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/8">
            {result.hits.map((hit, index) => (
              <li key={hit.username} className={index > 0 ? "border-t border-border/60" : undefined}>
                <Link
                  href={`/mesajlar/yeni?kullanici=${encodeURIComponent(hit.username)}`}
                  className="press flex items-center gap-3 px-3.5 py-3 hover:bg-muted/50"
                >
                  <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-sm font-semibold uppercase text-muted-foreground">
                    {hit.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- 44px avatar
                      <img src={hit.image} alt="" className="size-full object-cover" />
                    ) : (
                      hit.username.slice(0, 1)
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{hit.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">@{hit.username}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
