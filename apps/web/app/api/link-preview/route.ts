import { eq, db, schema } from "@serialanime/db";
import { parseAnimeSlugId } from "@serialanime/shared";
import { jsonError, jsonOk } from "@/lib/core/http";
import { SITE_URL } from "@/lib/core/site";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { findRoom, normalizeCode } from "@/lib/rooms/rooms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Preview {
  path: string;
  badge: string;
  title: string;
  subtitle: string;
  image: string | null;
}

/**
 * Site içi bağlantıların (anime, bölüm, oda) paylaşım kartı bilgisi.
 * Yalnızca kendi alan adımız ve göreli yollar çözülür; dış adresler için ağ isteği yapılmaz.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("path") ?? "";
  if (!raw) return jsonError("invalid_request", 400);

  let pathname: string;
  try {
    const parsed = new URL(raw, SITE_URL);
    const ownHosts = new Set([new URL(SITE_URL).host, "serialanime.us.ci", "www.serialanime.us.ci"]);
    if (!raw.startsWith("/") && !ownHosts.has(parsed.host)) return jsonOk({ preview: null });
    pathname = parsed.pathname.replace(/\/+$/, "") || "/";
  } catch {
    return jsonOk({ preview: null });
  }

  // /anime/[slug]/bolum/[n]
  const episodeMatch = pathname.match(/^\/anime\/([^/]+)\/bolum\/(\d+)$/);
  if (episodeMatch) {
    const id = parseAnimeSlugId(episodeMatch[1]!);
    const anime = id !== null ? await findAnimeByAnilistId(id).catch(() => null) : null;
    if (anime && !anime.isAdult) {
      const preview: Preview = {
        path: pathname,
        badge: `${episodeMatch[2]}. Bölüm`,
        title: anime.displayTitle,
        subtitle: "SerialAnime'da izle",
        image: anime.bannerUrl ?? anime.coverUrl ?? null,
      };
      return jsonOk({ preview });
    }
    return jsonOk({ preview: null });
  }

  // /anime/[slug]
  const animeMatch = pathname.match(/^\/anime\/([^/]+)$/);
  if (animeMatch) {
    const id = parseAnimeSlugId(animeMatch[1]!);
    const anime = id !== null ? await findAnimeByAnilistId(id).catch(() => null) : null;
    if (anime && !anime.isAdult) {
      const meta = [
        anime.seasonYear ? String(anime.seasonYear) : null,
        anime.episodes ? `${anime.episodes} bölüm` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      const preview: Preview = {
        path: pathname,
        badge: "Anime",
        title: anime.displayTitle,
        subtitle: meta || "SerialAnime'da incele",
        image: anime.coverUrl ?? anime.bannerUrl ?? null,
      };
      return jsonOk({ preview });
    }
    return jsonOk({ preview: null });
  }

  // /oda/[code]
  const roomMatch = pathname.match(/^\/oda\/([^/]+)$/);
  if (roomMatch) {
    const code = normalizeCode(roomMatch[1]);
    const room = code ? await findRoom(code) : null;
    if (!room) return jsonOk({ preview: null });
    const rows = await db
      .select({
        displayTitle: schema.anime.displayTitle,
        coverUrl: schema.anime.coverUrl,
        bannerUrl: schema.anime.bannerUrl,
        isAdult: schema.anime.isAdult,
      })
      .from(schema.anime)
      .where(eq(schema.anime.id, room.animeId))
      .limit(1)
      .catch(() => []);
    const anime = rows[0];
    if (!anime || anime.isAdult) return jsonOk({ preview: null });
    const preview: Preview = {
      path: pathname,
      badge: `Oda · ${room.code}`,
      title: anime.displayTitle,
      subtitle: `${room.episodeNumber}. Bölüm · Birlikte izleme daveti`,
      image: anime.bannerUrl ?? anime.coverUrl ?? null,
    };
    return jsonOk({ preview });
  }

  return jsonOk({ preview: null });
}