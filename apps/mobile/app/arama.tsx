import { useRouter } from "expo-router";
import { ArrowLeft, Search, X } from "lucide-react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage } from "../src/api";
import { fmtRelative } from "../src/format";
import { usePalette } from "../src/state";
import { radius, space } from "../src/theme";
import type { AnimeCard } from "../src/types";
import { Avatar, Card, Chip, EmptyState, Skeleton, Txt, Touch } from "../src/ui";

type SearchType = "anime" | "users" | "posts";

interface UserHit {
  username: string;
  name: string;
  image: string | null;
}

interface PostHit {
  id: string;
  body: string;
  createdAt: string;
  authorUsername: string | null;
}

const TYPES: { id: SearchType; label: string }[] = [
  { id: "anime", label: "Anime" },
  { id: "users", label: "Kullanıcı" },
  { id: "posts", label: "Gönderi" },
];

/**
 * Arama — sitenin arama katmanının native karşılığı. Üst çubuktaki arama alanı buraya gelir.
 * Sorgu 300 ms bekletilir (her tuşta istek atmamak için), sonuçlar türe göre gelir.
 */
export default function SearchScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("anime");
  const [anime, setAnime] = useState<AnimeCard[]>([]);
  const [users, setUsers] = useState<UserHit[]>([]);
  const [posts, setPosts] = useState<PostHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const trimmed = query.trim();
  const ready = trimmed.length >= 2;

  useEffect(() => {
    if (!ready) {
      setAnime([]);
      setUsers([]);
      setPosts([]);
      setError(null);
      return;
    }
    const id = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(() => {
      api<{ results: unknown[] }>(
        `/api/app/search?type=${type}&q=${encodeURIComponent(trimmed)}`,
      )
        .then((data) => {
          if (requestId.current !== id) return;
          setError(null);
          if (type === "anime") setAnime(data.results as AnimeCard[]);
          else if (type === "users") setUsers(data.results as UserHit[]);
          else setPosts(data.results as PostHit[]);
        })
        .catch((caught) => {
          if (requestId.current !== id) return;
          setError(errorMessage(caught));
        })
        .finally(() => {
          if (requestId.current === id) setLoading(false);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [ready, trimmed, type]);

  const resultsCount = useMemo(() => {
    if (type === "anime") return anime.length;
    if (type === "users") return users.length;
    return posts.length;
  }, [anime.length, posts.length, type, users.length]);

  return (
    <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top }}>
      <View style={[styles.head, { borderBottomColor: palette.border }]}>
        <Touch onPress={() => router.back()} accessibilityLabel="Geri" hitSlop={8}>
          <View style={styles.backButton}>
            <ArrowLeft size={19} color={palette.foreground} />
          </View>
        </Touch>
        <View
          style={[styles.field, { borderColor: palette.border, backgroundColor: palette.card }]}
        >
          <Search size={16} color={palette.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            autoFocus
            placeholder="Anime, kullanıcı veya gönderi ara"
            placeholderTextColor={palette.mutedForeground}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={{ flex: 1, color: palette.foreground, fontSize: 15, paddingVertical: 0 }}
          />
          {query ? (
            <Touch onPress={() => setQuery("")} accessibilityLabel="Temizle" hitSlop={8}>
              <X size={16} color={palette.mutedForeground} />
            </Touch>
          ) : null}
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md }}>
        {TYPES.map((entry) => (
          <Chip
            key={entry.id}
            label={entry.label}
            active={type === entry.id}
            onPress={() => setType(entry.id)}
          />
        ))}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: space.lg,
          gap: space.sm,
          paddingBottom: insets.bottom + space.xxxl,
        }}
      >
        {!ready ? (
          <EmptyState
            title="Ne aramak istersin?"
            text="En az iki harf yaz: anime adı, kullanıcı adı ya da gönderi metni."
          />
        ) : loading && resultsCount === 0 ? (
          <View style={{ gap: space.sm }}>
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} height={58} radius={radius.card} />
            ))}
          </View>
        ) : error ? (
          <EmptyState title="Arama yapılamadı" text={error} />
        ) : resultsCount === 0 ? (
          <EmptyState title="Sonuç yok" text={`“${trimmed}” için bir şey bulunamadı.`} />
        ) : type === "anime" ? (
          anime.map((item) => (
            <Touch
              key={item.id}
              onPress={() => router.push(`/anime/${item.id}`)}
              scaleOnPress={false}
            >
              <Card padded={false}>
                <View style={styles.row}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Txt size={14} weight="semibold" numberOfLines={2}>
                      {item.title}
                    </Txt>
                    <Txt size={11.5} tone="muted">
                      {[item.format, item.seasonYear ? String(item.seasonYear) : null, item.episodes ? `${item.episodes} bölüm` : null]
                        .filter(Boolean)
                        .join(" · ") || "Anime"}
                    </Txt>
                  </View>
                  {item.averageScore ? (
                    <Txt size={12} weight="semibold" tone="primary">
                      ★ {(item.averageScore / 10).toFixed(1).replace(".", ",")}
                    </Txt>
                  ) : null}
                </View>
              </Card>
            </Touch>
          ))
        ) : type === "users" ? (
          users.map((item) => (
            <Touch
              key={item.username}
              onPress={() => router.push(`/profil/${item.username}`)}
              scaleOnPress={false}
            >
              <Card padded={false}>
                <View style={styles.row}>
                  <Avatar uri={item.image} name={item.name} size={34} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt size={13.5} weight="semibold" numberOfLines={1}>
                      {item.name}
                    </Txt>
                    <Txt size={11.5} tone="muted">
                      @{item.username}
                    </Txt>
                  </View>
                </View>
              </Card>
            </Touch>
          ))
        ) : (
          posts.map((item) => (
            <Touch
              key={item.id}
              onPress={() => router.push(`/gonderi/${item.id}`)}
              scaleOnPress={false}
            >
              <Card>
                <Txt size={13} weight="semibold" tone="muted">
                  @{item.authorUsername ?? "kullanici"} · {fmtRelative(item.createdAt)}
                </Txt>
                <Txt size={13.5} numberOfLines={4} style={{ marginTop: 4, lineHeight: 20 }}>
                  {item.body}
                </Txt>
              </Card>
            </Touch>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  field: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.field,
    borderWidth: 1,
    paddingHorizontal: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    minHeight: 58,
  },
});
