import { BADGE_DEFINITIONS } from "@serialanime/shared";
import { getSessionUser } from "@/lib/auth/viewer";
import { listEarnedBadgeIds } from "@/lib/engagement/gamification";
import { listLibrary } from "@/lib/library/library";
import { listMyLists } from "@/lib/library/lists";
import { getProfileShowcase, getShowcaseSelection } from "@/lib/profile/showcase";
import { ShowcaseEditor } from "./ShowcaseEditor";

/**
 * Vitrin düzenleyicisinin veri kabuğu. Kütüphane ve listeler burada bir kez okunur; düzenleyici
 * yalnızca seçimleri yönetir. Her okuma kendi hatasını yutar: biri düşse de diğerleri çalışır.
 */
export async function ShowcaseSettings() {
  const user = await getSessionUser();
  if (!user) return null;

  const [selection, showcase, library, allLists, earned] = await Promise.all([
    getShowcaseSelection(user.id).catch(() => ({ animeIds: [], listId: null, badgeIds: [] })),
    getProfileShowcase(user.id, user.viewer).catch(() => null),
    listLibrary(user.id, user.viewer, "all", 120).catch(() => []),
    listMyLists(user.id).catch(() => []),
    listEarnedBadgeIds(user.id).catch(() => new Set<string>()),
  ]);

  return (
    <ShowcaseEditor
      initialAnimeIds={selection.animeIds}
      initialBadgeIds={selection.badgeIds}
      initialListId={selection.listId}
      initialLinks={showcase?.links ?? []}
      badges={BADGE_DEFINITIONS.filter((badge) => earned.has(badge.id)).map((badge) => ({
        id: badge.id,
        title: badge.title,
        description: badge.description,
        rarity: badge.rarity,
        symbol: badge.symbol,
      }))}
      library={library.map((item) => ({
        id: item.id,
        title: item.title,
        coverUrl: item.coverUrl,
        coverColor: item.coverColor,
      }))}
      lists={allLists
        .filter((list) => list.visibility === "public")
        .map((list) => ({ id: list.id, name: list.name, itemCount: list.itemCount }))}
    />
  );
}
