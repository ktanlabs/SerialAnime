import { useLocalSearchParams, useRouter } from "expo-router";
import { Search, X } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { PosterCard } from "../../src/poster";
import { usePalette, useRemote } from "../../src/state";
import { font, radius, space } from "../../src/theme";
import { useLayout } from "../../src/tv";
import type { AnimeCard, BrowseResponse } from "../../src/types";
import { Button, Chip, EmptyState, Skeleton, Touch, Txt } from "../../src/ui";

const SORTS = [
  { id: "popularity", label: "Popüler" },
  { id: "score", label: "Puan" },
  { id: "newest", label: "En yeni" },
] as const;

const GENRES: { id: string; label: string }[] = [
  { id: "", label: "Tümü" },
  { id: "Action", label: "Aksiyon" },
  { id: "Adventure", label: "Macera" },
  { id: "Comedy", label: "Komedi" },
  { id: "Drama", label: "Dram" },
  { id: "Fantasy", label: "Fantastik" },
  { id: "Romance", label: "Romantik" },
  { id: "Sci-Fi", label: "Bilim kurgu" },
  { id: "Slice of Life", label: "Günlük yaşam" },
  { id: "Supernatural", label: "Doğaüstü" },
  { id: "Mystery", label: "Gizem" },
  { id: "Sports", label: "Spor" },
  { id: "Mecha", label: "Mecha" },
];

/**
 * Katalog: arama + tür + sıralama tek ekranda. Süzgeçler sunucuya doğrulanmış adlarla gider
 * (`parseBrowseFilters`), 18+ / Safe Mode kararı da sunucuda verilir.
 */
export default function BrowseScreen() {
  const router = useRouter();
  const palette = usePalette();
  const params = useLocalSearchParams<{ tur?: string }>();
  const { width, posterColumns } = useLayout();

  const [genre, setGenre] = useState<string>(params.tur ?? "");
  const [sort, setSort] = useState<(typeof SORTS)[number]["id"]>("popularity");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AnimeCard[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [genre, sort, debounced]);

  const searching = debounced.length >= 2;
  const browsePath = `/api/app/browse?sirala=${sort}${genre ? `&tur=${encodeURIComponent(genre)}` : ""}&sayfa=${page}`;
  const browse = useRemote<BrowseResponse>(searching ? null : browsePath);
  /* Native arama ucu: `/api/search` izleyiciyi çerezden okur, bearer oturumunda sonuç vermezdi. */
  const search = useRemote<{ results: AnimeCard[] }>(
    searching ? `/api/app/search?q=${encodeURIComponent(debounced)}&type=anime` : null,
  );

  useEffect(() => {
    if (searching || !browse.data) return;
    setItems((previous) => (page === 1 ? browse.data!.items : [...previous, ...browse.data!.items]));
  }, [browse.data, page, searching]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (searching) await search.reload(true);
    else {
      setPage(1);
      await browse.reload(true);
    }
    setRefreshing(false);
  }, [browse, search, searching]);

  const visible = searching ? (search.data?.results ?? []) : items;
  const loading = searching ? search.loading : browse.loading && items.length === 0;
  const gridWidth = width - space.lg * 2;
  const cardWidth = Math.floor((gridWidth - space.md * (posterColumns - 1)) / posterColumns);

  const genreLabel = useMemo(
    () => GENRES.find((entry) => entry.id === genre)?.label ?? "Tümü",
    [genre],
  );

  return (
    <Page refreshing={refreshing} onRefresh={onRefresh}>
      <View style={{ gap: space.md }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          Katalog
        </Txt>

        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Search size={17} color={palette.mutedForeground} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Anime, tür ya da stüdyo ara"
            placeholderTextColor={palette.mutedForeground}
            style={[styles.searchInput, { color: palette.foreground, fontFamily: font.regular }]}
            returnKeyType="search"
            autoCorrect={false}
          />
          {query.length > 0 ? (
            <Touch onPress={() => setQuery("")} accessibilityLabel="Aramayı temizle" hitSlop={10}>
              <X size={16} color={palette.mutedForeground} />
            </Touch>
          ) : null}
        </View>
      </View>

      {!searching ? (
        <View style={{ gap: space.sm }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }}
          >
            {GENRES.map((entry) => (
              <Chip
                key={entry.id || "all"}
                label={entry.label}
                active={genre === entry.id}
                onPress={() => setGenre(entry.id)}
              />
            ))}
          </ScrollView>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {SORTS.map((entry) => (
              <Chip
                key={entry.id}
                label={entry.label}
                active={sort === entry.id}
                onPress={() => setSort(entry.id)}
              />
            ))}
          </View>
        </View>
      ) : null}

      <Txt tone="muted" size={12.5}>
        {searching
          ? `"${debounced}" için ${visible.length} sonuç`
          : `${genreLabel} · ${visible.length} başlık`}
      </Txt>

      {loading ? (
        <View style={styles.grid}>
          {Array.from({ length: 9 }).map((_, index) => (
            <View key={index} style={{ width: cardWidth, gap: space.sm }}>
              <Skeleton height={Math.round(cardWidth * 1.5)} radius={radius.card} />
              <Skeleton height={10} width="85%" />
            </View>
          ))}
        </View>
      ) : visible.length === 0 ? (
        <EmptyState
          title={searching ? "Sonuç bulunamadı" : "Bu süzgeçte başlık yok"}
          text={searching ? "Farklı bir kelime dene." : "Başka bir tür seçmeyi dene."}
        />
      ) : (
        <View style={styles.grid}>
          {visible.map((item) => (
            <PosterCard
              key={item.id}
              item={item}
              width={cardWidth}
              onPress={() => router.push(`/anime/${item.id}`)}
            />
          ))}
        </View>
      )}

      {!searching && browse.data?.hasMore ? (
        <Button
          label="Daha fazla yükle"
          variant="outline"
          onPress={() => setPage((current) => current + 1)}
          loading={browse.loading}
          full
        />
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.field,
    paddingHorizontal: space.md,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: space.md,
    rowGap: space.lg,
  },
});
