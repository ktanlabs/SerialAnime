import { Image } from "expo-image";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { Search } from "lucide-react-native";
import { api, errorMessage, mediaUrl } from "./api";
import { font, space } from "./theme";
import type { AnimeCard } from "./types";
import { Pressable, TvLoading } from "./tv-kit";

/**
 * TV araması: kumandayla yazılan sorgu, 320 ms sonra sunucuya gider; sonuçlar ızgarada
 * gösterilir. Kısa basış detaya, uzun basış doğrudan ilk bölüme gider.
 */
export function TvSearch({
  onBack,
  onOpen,
  onPlay,
}: {
  onBack: () => void;
  onOpen: (id: number) => void;
  onPlay: (id: number, episode: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AnimeCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await api<{ results: AnimeCard[] }>(
          `/api/app/search?q=${encodeURIComponent(trimmed)}&type=anime`,
        );
        if (!cancelled) {
          setResults(data.results ?? []);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) setError(errorMessage(caught));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 320);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <View style={styles.searchRoot}>
      <View style={styles.searchBar}>
        <Search size={20} color="rgba(255,255,255,0.6)" />
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          placeholder="Anime ara"
          placeholderTextColor="rgba(255,255,255,0.35)"
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
        />
        <Pressable
          onPress={onBack}
          style={({ focused, pressed }) => [
            styles.topButton,
            (focused || pressed) && { backgroundColor: "rgba(255,255,255,0.18)" },
          ]}
        >
          <Text style={styles.topButtonText}>Kapat</Text>
        </Pressable>
      </View>

      {loading ? <TvLoading label="Aranıyor…" compact /> : null}

      {!loading && error ? <Text style={styles.emptyText}>{error}</Text> : null}

      {!loading && !error && query.trim().length >= 2 && results.length === 0 ? (
        <Text style={styles.emptyText}>Sonuç bulunamadı.</Text>
      ) : null}

      {results.length > 0 ? (
        <>
          <View style={styles.railHead}>
            <Text style={styles.railTitle}>Sonuçlar</Text>
            <Text style={styles.railHint}>{results.length} başlık</Text>
          </View>
          <View style={styles.resultsGrid}>
            {results.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => onOpen(item.id)}
                onLongPress={() => onPlay(item.id, 1)}
                style={({ focused, pressed }) => [
                  styles.resultCard,
                  (focused || pressed) && styles.resultCardFocused,
                ]}
              >
                <View style={styles.resultPoster}>
                  {mediaUrl(item.coverUrl) ? (
                    <Image
                      source={{ uri: mediaUrl(item.coverUrl) as string }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={150}
                    />
                  ) : null}
                </View>
                <Text style={styles.posterTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.posterMeta} numberOfLines={1}>
                  {[item.format, item.seasonYear ? String(item.seasonYear) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  searchRoot: { flex: 1, paddingHorizontal: 64, gap: space.lg },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    height: 56,
    paddingHorizontal: space.lg,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    marginTop: space.sm,
  },
  searchInput: {
    flex: 1,
    color: "#ffffff",
    fontFamily: font.regular,
    fontSize: 17,
    paddingVertical: 0,
  },
  resultsGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  resultCard: { width: 150, gap: 6, padding: 6, borderRadius: 12 },
  resultCardFocused: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  resultPoster: {
    width: 138,
    height: 207,
    borderRadius: 9,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  railHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.md,
    marginBottom: space.md,
  },
  railTitle: { color: "#ffffff", fontSize: 20, letterSpacing: -0.5, fontFamily: font.semibold },
  railHint: { color: "rgba(255,255,255,0.4)", fontSize: 12.5, fontFamily: font.regular },
  topButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    height: 38,
    paddingHorizontal: space.md,
    borderRadius: 10,
  },
  topButtonText: { color: "#ffffff", fontSize: 13, fontFamily: font.medium },
  posterTitle: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 13.5,
    marginTop: 2,
    fontFamily: font.medium,
  },
  posterMeta: { color: "rgba(255,255,255,0.4)", fontSize: 11.5, fontFamily: font.regular },
  emptyText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 14,
    textAlign: "center",
    fontFamily: font.regular,
  },
});
