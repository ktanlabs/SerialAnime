import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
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
  external?: boolean;
}

function isPrivateIp(ip: string): boolean {
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (isIP(ip) === 4) {
    const [a = 0, b = 0] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  return lower === "::1" || lower === "::" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80");
}

async function assertPublicHost(hostname: string): Promise<boolean> {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  if (isIP(host)) return !isPrivateIp(host);
  try {
    const records = await lookup(host, { all: true });
    return records.length > 0 && records.every((record) => !isPrivateIp(record.address));
  } catch {
    return false;
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function metaContent(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i"),
      new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i"),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]?.trim()) return decodeEntities(match[1]);
    }
  }
  return null;
}

async function fetchExternalPreview(target: URL): Promise<Preview | null> {
  if (target.protocol !== "http:" && target.protocol !== "https:") return null;
  if (!(await assertPublicHost(target.hostname))) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(target.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "SerialAnimeLinkPreview/1.0 (+https://serialanime.us.ci)",
        Accept: "text/html,application/xhtml+xml",
      },
      cache: "no-store",
    });
    if (!response.ok) return null;
    // Yönlendirme sonrası hedefin de herkese açık olduğundan emin ol.
    if (!(await assertPublicHost(new URL(response.url).hostname))) return null;
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("text/html") && !type.includes("application/xhtml")) return null;
    const html = (await response.text()).slice(0, 200_000);

    const title =
      metaContent(html, ["og:title", "twitter:title"]) ??
      decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    if (!title) return null;
    const description =
      metaContent(html, ["og:description", "twitter:description", "description"]) ?? "";
    const rawImage = metaContent(html, ["og:image", "og:image:secure_url", "twitter:image", "twitter:image:src"]);
    let image: string | null = null;
    if (rawImage) {
      try {
        const resolved = new URL(rawImage, response.url);
        if (resolved.protocol === "https:" || resolved.protocol === "http:") image = resolved.toString();
      } catch {
        image = null;
      }
    }
    return {
      path: target.toString(),
      badge: target.hostname.replace(/^www\./, ""),
      title: title.slice(0, 140),
      subtitle: description.slice(0, 220),
      image,
      external: true,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Bağlantı önizlemesi.
 * - `?path=/anime/...` → site içi anime/bölüm/oda kartı (veritabanından).
 * - `?url=https://...` → dış sitenin Open Graph verileri (SSRF korumalı sunucu fetch'i).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("path") ?? "";
  const external = url.searchParams.get("url") ?? "";

  if (external) {
    try {
      const target = new URL(external);
      const preview = await fetchExternalPreview(target);
      return jsonOk({ preview });
    } catch {
      return jsonOk({ preview: null });
    }
  }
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
