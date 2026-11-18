import type { Metadata } from "next";
import { currentSeason, SEASON_LABELS } from "@serialanime/shared";
import { TvApp, type TvCard, type TvRow } from "@/components/tv/TvApp";
import { listNewest, listSeason, listSpotlight, listTrending } from "@/lib/catalog/catalog";
import { getViewer } from "@/lib/auth/viewer";

export const metadata: Metadata = {
  title: "TV görünümü",
  description: "SerialAnime'i büyük ekranda gezin; telefonundan QR ile devam et.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

function toCard(item: {
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  format: string | null;
  episodes: number | null;
  seasonYear: number | null;
  averageScore: number | null;
}): TvCard {
  return {
    slug: item.slug,
    title: item.title,
    coverUrl: item.coverUrl,
    coverColor: item.coverColor,
    format: item.format,
    episodes: item.episodes,
    seasonYear: item.seasonYear,
    score: item.averageScore ? Math.round(item.averageScore) / 10 : null,
  };
}

/**
 * TV görünümü.
 *
 * Aynı katalog, kumanda için tasarlanmış bir yüzeyde: büyük kartlar, yön tuşlarıyla gezinme,
 * odaklanan içeriğin telefonunda açılması için QR. Uygulama kabuğu (üst/alt çubuk) bu yolda
 * gizlenir; sayfa kendi tam ekran düzenini kurar. Android TV istemcisi aynı API'leri kullanır,
 * bu sayfa tarayıcılı TV'ler ve yayın çubukları için çalışan sürümdür.
 */
export default async function TvPage() {
  const viewer = await getViewer();
  const season = currentSeason(new Date());

  const [spotlight, seasonal, trending, newest] = await Promise.all([
    listSpotlight(viewer, 1).catch(() => []),
    listSeason(viewer, season, 14).catch(() => []),
    listTrending(viewer, 14).catch(() => []),
    listNewest(viewer, 14).catch(() => []),
  ]);

  const hero = spotlight[0] ?? seasonal[0] ?? null;
  const rows: TvRow[] = [
    { title: "Bu sezon", hint: `${SEASON_LABELS[season.season] ?? ""} ${season.year}`, items: seasonal.map(toCard) },
    { title: "Trend", hint: "Bu hafta en çok izlenenler", items: trending.map(toCard) },
    { title: "Yeni eklenenler", hint: "Katalogdaki son kayıtlar", items: newest.map(toCard) },
  ].filter((row) => row.items.length > 0);

  const synopsis = hero && "synopsis" in hero && typeof hero.synopsis === "string" ? hero.synopsis : null;
  const heroCard = hero ? { ...toCard(hero), synopsis } : null;

  return <TvApp hero={heroCard} rows={rows} />;
}
