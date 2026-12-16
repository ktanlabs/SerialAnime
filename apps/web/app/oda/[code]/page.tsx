import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight, Radio, Users } from "lucide-react";
import { eq, db, schema } from "@serialanime/db";
import { findRoom, normalizeCode } from "@/lib/rooms/rooms";
import { SITE_NAME } from "@/lib/core/site";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ code: string }>;
}

async function loadInvite(rawCode: string) {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  const room = await findRoom(code);
  if (!room) return null;
  const rows = await db
    .select({
      displayTitle: schema.anime.displayTitle,
      slug: schema.anime.slug,
      coverUrl: schema.anime.coverUrl,
      bannerUrl: schema.anime.bannerUrl,
      episodes: schema.anime.episodes,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, room.animeId))
    .limit(1)
    .catch(() => []);
  const anime = rows[0];
  if (!anime) return null;
  return { room, anime };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  const invite = await loadInvite(code);
  if (!invite) return { title: "Oda bulunamadı", robots: { index: false, follow: false } };
  const title = `${invite.anime.displayTitle} · ${invite.room.episodeNumber}. Bölüm oda daveti`;
  const description = `Birlikte izleme odası. Katılmak için bağlantıya gir. Oda kodu: ${invite.room.code}`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: `/oda/${invite.room.code}`,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function RoomInvitePage({ params }: PageProps) {
  const { code } = await params;
  const invite = await loadInvite(code);
  if (!invite) notFound();
  const { room, anime } = invite;
  const joinHref = `/anime/${anime.slug}/bolum/${room.episodeNumber}?oda=${room.code}`;
  const cover = anime.bannerUrl ?? anime.coverUrl;

  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-lg flex-col items-center justify-center px-4 py-10">
      <section className="w-full overflow-hidden rounded-[1.6rem] border border-border bg-card shadow-float">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-secondary">
          {cover ? (
            <Image src={cover} alt="" fill unoptimized sizes="(max-width: 512px) 100vw, 512px" className="object-cover" />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/10" />
          <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
            <Radio className="size-3.5 text-primary" aria-hidden="true" />
            Birlikte izleme odası
          </span>
          <div className="absolute inset-x-4 bottom-3">
            <p className="line-clamp-2 text-xl font-extrabold leading-tight tracking-tight text-white">
              {anime.displayTitle}
            </p>
            <p className="mt-0.5 text-xs font-medium text-white/70">
              {room.episodeNumber}. Bölüm{anime.episodes ? ` · ${anime.episodes} bölüm` : ""}
            </p>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/40 px-4 py-3">
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">Oda kodu</p>
              <p className="font-mono text-2xl font-extrabold tracking-[0.18em]">{room.code}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground ring-1 ring-border">
              <Users className="size-3.5" aria-hidden="true" />
              {room.maxMembers} kişi
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Bir arkadaşın seni bu bölümü birlikte izlemeye çağırdı. Oynatma ve sohbet odada eş zamanlı ilerler.
          </p>

          <Link
            href={joinHref}
            className="press mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-[0_10px_28px_-12px_var(--primary)] transition-[opacity,transform] hover:opacity-90 active:scale-[0.99]"
          >
            Odaya katıl
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/anime/${anime.slug}`}
            className="press mt-2 inline-flex h-10 w-full items-center justify-center rounded-2xl text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Anime sayfasına git
          </Link>
        </div>
      </section>
    </main>
  );
}