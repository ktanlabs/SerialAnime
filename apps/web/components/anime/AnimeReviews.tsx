"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Loader2, PenLine, Star } from "lucide-react";
import { relativeTimeTr } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";

interface Review {
  id: string;
  score: number;
  body: string;
  updatedAt: string;
  mine: boolean;
  author: { name: string; username: string | null; image: string | null };
}

interface ReviewsData {
  reviews: Review[];
  count: number;
  average: number | null;
  signedIn: boolean;
  mine: { score: number; body: string } | null;
}

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const MAX_LENGTH = 1200;
const MIN_LENGTH = 10;

function formatScore(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

/** Anime eleştirileri: 1–10 puan + yazı. Ortalama ve son eleştiriler tek yüzeyde. */
export function AnimeReviews({ animeId }: { animeId: number }) {
  const isClient = useIsClient();
  const [data, setData] = useState<ReviewsData | null>(null);
  const [error, setError] = useState(false);

  const [score, setScore] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/reviews?animeId=${animeId}`, { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const next = (await response.json()) as ReviewsData;
      setData(next);
      setError(false);
      if (next.mine) {
        setScore((current) => current ?? next.mine!.score);
        setText((current) => (current ? current : next.mine!.body));
      }
    } catch {
      setError(true);
    }
  }, [animeId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!score || text.trim().length < MIN_LENGTH || posting) return;
    setPosting(true);
    setFormError(null);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId, score, body: text }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setFormError(
          payload.error === "review_too_short"
            ? `Eleştiri en az ${MIN_LENGTH} karakter olmalı.`
            : payload.error === "review_too_long"
              ? `Eleştiri en fazla ${MAX_LENGTH} karakter olabilir.`
              : payload.error === "unauthorized"
                ? "Eleştiri yazmak için giriş yapmalısın."
                : "Eleştiri kaydedilemedi. Tekrar dene.",
        );
        return;
      }
      await load();
    } catch {
      setFormError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <section aria-labelledby="elestiriler-baslik" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="elestiriler-baslik" className="screen-head">
            Eleştiriler
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {data ? (data.count > 0 ? `${data.count} eleştiri` : "İlk eleştiriyi sen yaz") : "Yükleniyor…"}
          </p>
        </div>
        {data?.average !== null && data?.average !== undefined ? (
          <span className="inline-flex shrink-0 items-baseline gap-1 rounded-control border bg-card px-2.5 py-1.5 shadow-surface">
            <Star className="size-3.5 translate-y-0.5 fill-mikan text-mikan" aria-hidden="true" />
            <span className="text-lg font-bold tabular-nums leading-none">{formatScore(data.average)}</span>
            <span className="text-[0.6875rem] text-muted-foreground">/ 10</span>
          </span>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-surface border bg-card p-3.5 text-sm">
          <p className="text-muted-foreground">Eleştiriler yüklenemedi.</p>
          <button type="button" onClick={() => void load()} className="mt-1.5 font-semibold text-primary">
            Tekrar dene
          </button>
        </div>
      ) : null}

      {data?.signedIn ? (
        <form onSubmit={submit} className="rounded-surface border bg-card p-3.5 shadow-surface">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <PenLine className="size-4 text-primary" aria-hidden="true" />
            {data.mine ? "Eleştirini güncelle" : "Eleştiri yaz"}
          </p>

          <div className="mt-2.5 flex flex-col gap-2">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-muted-foreground">Puanın</span>
            <div className="hide-scrollbar -mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5">
              {SCORES.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setScore(value)}
                  aria-pressed={score === value}
                  className={cn(
                    "press-flat grid size-9 shrink-0 place-items-center rounded-full border text-sm font-bold tabular-nums transition-colors",
                    score === value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <label className="sr-only" htmlFor="review-text">
            Eleştirin
          </label>
          <textarea
            id="review-text"
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, MAX_LENGTH))}
            rows={3}
            placeholder="Bu anime hakkında ne düşünüyorsun?"
            className="mt-2.5 w-full resize-y rounded-control bg-secondary px-3 py-2.5 text-[0.9375rem] outline-none ring-1 ring-transparent placeholder:text-muted-foreground focus:ring-primary"
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className={cn("text-xs tabular-nums", text.length < MIN_LENGTH ? "text-muted-foreground" : "text-muted-foreground")}>
              {text.length} / {MAX_LENGTH}
            </span>
            <button
              type="submit"
              disabled={!score || text.trim().length < MIN_LENGTH || posting}
              className="inline-flex h-9 items-center gap-1.5 rounded-control bg-primary px-4 text-[0.8125rem] font-semibold text-primary-foreground disabled:opacity-40"
            >
              {posting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {data.mine ? "Güncelle" : "Yayınla"}
            </button>
          </div>
          {formError ? (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {formError}
            </p>
          ) : null}
        </form>
      ) : (
        <p className="rounded-surface border border-dashed bg-card p-3.5 text-sm text-muted-foreground">
          Eleştiri yazmak için{" "}
          <Link href="/giris" className="font-semibold text-primary">
            giriş yap
          </Link>
          .
        </p>
      )}

      {data && data.reviews.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {data.reviews.map((review) => (
            <li key={review.id} className="rounded-surface border bg-card p-3.5">
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-[0.65rem] font-semibold uppercase text-muted-foreground">
                  {review.author.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- 28px yazar avatarı
                    <img src={review.author.image} alt="" className="size-full object-cover" loading="lazy" />
                  ) : (
                    review.author.name.charAt(0)
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.8125rem] font-semibold">
                    {review.author.username ? (
                      <Link href={`/u/${encodeURIComponent(review.author.username)}`} className="hover:underline">
                        {review.author.username}
                      </Link>
                    ) : (
                      review.author.name
                    )}
                    {review.mine ? <span className="ml-1.5 text-[0.65rem] font-medium text-primary">sen</span> : null}
                  </p>
                  <p className="text-[0.65rem] text-muted-foreground">
                    {isClient ? relativeTimeTr(review.updatedAt) : ""}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-item bg-secondary px-2 py-1 text-xs font-bold tabular-nums">
                  <Star className="size-3 fill-mikan text-mikan" aria-hidden="true" />
                  {review.score}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line break-words text-[0.9rem] leading-relaxed text-muted-foreground">
                {review.body}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
