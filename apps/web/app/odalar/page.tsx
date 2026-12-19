import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, gt, schema } from "@serialanime/db";
import { db } from "@serialanime/db";
import { Radio, Users } from "lucide-react";
import { EmptyState, Page, PageHeader } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Odalar", robots: { index: false, follow: true } };
export const dynamic = "force-dynamic";

const ACTIVE_ROOM_TTL_MS = 6 * 60 * 60_000;

/** Sunucu bileşeni istek başına çalışır; zaman okuması bilinçli olarak burada yapılır. */
function activeRoomCutoff(): Date {
  return new Date(Date.now() - ACTIVE_ROOM_TTL_MS);
}

/** Keşfedilebilir (herkese açık) birlikte izleme odaları. Bağlantı gerekmez. */
export default async function RoomsPage() {
  const cutoff = activeRoomCutoff();
  const rows = await db
    .select({
      code: schema.watchRoom.code,
      episodeNumber: schema.watchRoom.episodeNumber,
      maxMembers: schema.watchRoom.maxMembers,
      chatEnabled: schema.watchRoom.chatEnabled,
      updatedAt: schema.watchRoom.updatedAt,
      animeTitle: schema.anime.displayTitle,
      animeSlug: schema.anime.slug,
      coverUrl: schema.anime.coverUrl,
      bannerUrl: schema.anime.bannerUrl,
    })
    .from(schema.watchRoom)
    .innerJoin(schema.anime, eq(schema.watchRoom.animeId, schema.anime.id))
    .where(
      and(
        eq(schema.watchRoom.active, true),
        eq(schema.watchRoom.visibility, "public"),
        gt(schema.watchRoom.updatedAt, cutoff),
      ),
    )
    .orderBy(desc(schema.watchRoom.updatedAt))
    .limit(40)
    .catch(() => []);

  return (
    <Page className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Birlikte izle"
        title="Odalar"
        description="Herkese açık odaları keşfet ve birlikte izlemeye katıl. Bağlantı gerekmez."
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={Radio}
          title="Şu an açık oda yok"
          description="Bir anime bölümünü birlikte izlemek için oda oluşturduğunda burada listelenir."
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((room) => (
            <li key={room.code} className="min-w-0">
              <Link
                href={`/oda/${room.code}`}
                className="group flex h-full flex-col overflow-hidden rounded-surface border border-border bg-card shadow-surface transition-colors hover:bg-muted/40"
              >
                <span className="relative block aspect-video w-full overflow-hidden bg-secondary">
                  {room.bannerUrl || room.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- harici kapak
                    <img
                      src={(room.bannerUrl ?? room.coverUrl) as string}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : null}
                  <span aria-hidden="true" className="cinema-scrim-card pointer-events-none absolute inset-0" />
                  <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1.5 text-[0.7rem] font-bold tracking-wide text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
                    <span className="size-1.5 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
                    CANLI · {room.code}
                  </span>
                </span>
                <span className="flex flex-1 flex-col gap-1 p-3.5">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug">{room.animeTitle}</span>
                  <span className="text-xs text-muted-foreground">{room.episodeNumber}. Bölüm</span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="size-3.5" aria-hidden="true" />
                    En fazla {room.maxMembers} kişi
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
