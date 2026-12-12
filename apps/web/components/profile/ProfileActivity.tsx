import Link from "next/link";
import { ImageIcon, MessageSquare, PencilLine, Star } from "lucide-react";
import { and, db, desc, eq, isNull, schema } from "@serialanime/db";
import { relativeTimeTr } from "@serialanime/shared";

const AVATAR_TILE = "grid size-11 shrink-0 place-items-center rounded-control bg-secondary text-muted-foreground";

/**
 * Kullanıcının gerçek puanlamaları (anime_reviews.score), incelemeleri ve
 * yorumları. Profil sayfası bu listeleri doğrudan veritabanından okur:
 * topluluk akışına yönlendirme yoktur, kayıtların kendisi gösterilir.
 */

interface ReviewRow {
  animeId: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  score: number;
  body: string;
  updatedAt: Date;
}

async function loadReviews(userId: string, limit: number): Promise<ReviewRow[]> {
  return db
    .select({
      animeId: schema.animeReview.animeId,
      slug: schema.anime.slug,
      title: schema.anime.displayTitle,
      coverUrl: schema.anime.coverUrl,
      score: schema.animeReview.score,
      body: schema.animeReview.body,
      updatedAt: schema.animeReview.updatedAt,
    })
    .from(schema.animeReview)
    .innerJoin(schema.anime, eq(schema.anime.id, schema.animeReview.animeId))
    .where(eq(schema.animeReview.userId, userId))
    .orderBy(desc(schema.animeReview.updatedAt))
    .limit(limit)
    .catch(() => []);
}

function AnimeThumb({ row }: { row: Pick<ReviewRow, "coverUrl" | "title"> }) {
  return (
    <span className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-item bg-muted">
      {row.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- 40px sabit küçük kapak
        <img src={row.coverUrl} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <span className="grid size-full place-items-center">
          <ImageIcon className="size-4" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

function EmptyLine({ children }: { children: string }) {
  return (
    <p className="rounded-control bg-secondary/50 px-3.5 py-3 text-sm text-muted-foreground">{children}</p>
  );
}

export async function ProfileRatings({ userId, limit = 20 }: { userId: string; limit?: number }) {
  const rows = await loadReviews(userId, limit);
  if (rows.length === 0) return <EmptyLine>Henüz puanlama yok. Bir animeye 1–10 arası puan ver.</EmptyLine>;

  return (
    <ul className="flex flex-col divide-y divide-border/60">
      {rows.map((row) => (
        <li key={row.animeId}>
          <Link
            href={`/anime/${row.slug}`}
            className="flex items-center gap-3 py-2.5 transition-colors hover:text-primary"
          >
            <AnimeThumb row={row} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 block text-[0.875rem] font-semibold leading-snug">{row.title}</span>
              <span className="mt-0.5 block text-[0.6875rem] text-muted-foreground">
                {relativeTimeTr(row.updatedAt.toISOString())}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-baseline gap-0.5 rounded-full bg-primary/10 px-2.5 py-1 text-sm font-bold tabular-nums text-primary">
              {row.score}
              <span className="text-[0.625rem] font-medium text-primary/70">/10</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function ProfileReviews({ userId, limit = 20 }: { userId: string; limit?: number }) {
  const rows = await loadReviews(userId, limit);
  if (rows.length === 0) return <EmptyLine>Henüz eleştiri yok. Bir anime sayfasında eleştirini yaz.</EmptyLine>;

  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => (
        <li key={row.animeId} className="rounded-control border border-border bg-secondary/30 p-3">
          <div className="flex items-center gap-2.5">
            <AnimeThumb row={row} />
            <span className="min-w-0 flex-1">
              <Link href={`/anime/${row.slug}`} className="line-clamp-1 block text-[0.875rem] font-semibold hover:text-primary">
                {row.title}
              </Link>
              <span className="mt-0.5 flex items-center gap-2 text-[0.6875rem] text-muted-foreground">
                <span className="inline-flex items-center gap-0.5 font-semibold text-primary">
                  <Star className="size-3 fill-current" aria-hidden="true" />
                  {row.score}/10
                </span>
                {relativeTimeTr(row.updatedAt.toISOString())}
              </span>
            </span>
            <PencilLine className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="mt-2 whitespace-pre-line text-[0.8125rem] leading-relaxed text-foreground/85 line-clamp-4">
            {row.body}
          </p>
        </li>
      ))}
    </ul>
  );
}

interface CommentRow {
  id: string;
  body: string;
  createdAt: Date;
  episodeNumber: number | null;
  slug: string;
  title: string;
}

export async function ProfileComments({ userId, limit = 20 }: { userId: string; limit?: number }) {
  const rows = await db
    .select({
      id: schema.comment.id,
      body: schema.comment.body,
      createdAt: schema.comment.createdAt,
      episodeNumber: schema.comment.episodeNumber,
      slug: schema.anime.slug,
      title: schema.anime.displayTitle,
    })
    .from(schema.comment)
    .innerJoin(schema.anime, eq(schema.anime.id, schema.comment.animeId))
    .where(and(eq(schema.comment.userId, userId), isNull(schema.comment.deletedAt)))
    .orderBy(desc(schema.comment.createdAt))
    .limit(limit)
    .catch(() => [] as CommentRow[]);

  if (rows.length === 0) return <EmptyLine>Henüz yorum yok. Bölüm ve anime sayfalarında yorum yaz.</EmptyLine>;

  return (
    <ul className="flex flex-col divide-y divide-border/60">
      {rows.map((row) => (
        <li key={row.id} className="py-2.5">
          <div className="flex items-center gap-2 text-[0.6875rem] text-muted-foreground">
            <MessageSquare className="size-3 shrink-0" aria-hidden="true" />
            <Link href={`/anime/${row.slug}`} className="truncate font-semibold text-foreground hover:text-primary">
              {row.title}
            </Link>
            {row.episodeNumber ? <span className="shrink-0">· {row.episodeNumber}. bölüm</span> : null}
            <span className="ml-auto shrink-0">{relativeTimeTr(row.createdAt.toISOString())}</span>
          </div>
          <p className="mt-1 line-clamp-3 whitespace-pre-line text-[0.8125rem] leading-relaxed text-foreground/85">
            {row.body}
          </p>
        </li>
      ))}
    </ul>
  );
}
