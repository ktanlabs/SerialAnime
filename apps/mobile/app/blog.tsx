import { useRouter } from "expo-router";
import { ArrowUpRight, Newspaper } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useRemote } from "../src/state";
import { radius, space } from "../src/theme";
import { Badge, Card, EmptyState, Skeleton, Txt, Touch } from "../src/ui";

/**
 * Blog — sitenin `/blog` sayfasının native karşılığı.
 *
 * Yazılar yalnızca yayınlanmış kayıtlardan gelir (`/api/app/blog`); ilk yazı öne çıkan
 * kart olarak, kalanlar liste hâlinde gösterilir.
 */

interface BlogListItem {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  authorName: string | null;
}

interface BlogResponse {
  posts: BlogListItem[] | null;
  available: boolean;
}

const DATE_FORMAT = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Istanbul",
});

export default function BlogScreen() {
  const router = useRouter();
  const palette = usePalette();
  const remote = useRemote<BlogResponse>("/api/app/blog");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await remote.reload(true);
    setRefreshing(false);
  }, [remote]);

  const posts = remote.data?.posts ?? null;
  const [featured, ...rest] = posts ?? [];

  return (
    <Page
      header={<AppHeader title="Blog" subtitle="Duyurular ve yazılar" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <View style={{ gap: space.xs }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          Blog
        </Txt>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          Duyurular, rehberler ve sezon değerlendirmeleri.
        </Txt>
      </View>

      {remote.loading && !remote.data ? (
        <View style={{ gap: space.md }}>
          <Skeleton height={150} radius={radius.sheet} />
          <Skeleton height={96} radius={radius.card} />
          <Skeleton height={96} radius={radius.card} />
        </View>
      ) : posts === null ? (
        <EmptyState
          title="Yazılar yüklenemiyor"
          text="Blog şu an alınamıyor. Biraz sonra tekrar dene."
          actionLabel="Tekrar dene"
          onAction={() => void remote.reload()}
        />
      ) : posts.length === 0 ? (
        <EmptyState
          title="Henüz yazı yok"
          text="İlk yazı yayınlandığında burada görünecek."
        />
      ) : (
        <>
          {featured ? (
            <Touch
              onPress={() => router.push(`/blog/${featured.slug}`)}
              scaleOnPress={false}
              accessibilityLabel={featured.title}
            >
              <Card style={{ gap: space.sm }}>
                <View style={styles.metaRow}>
                  <Badge label="Öne çıkan" tone="primary" />
                  <Txt size={11} tone="muted">
                    {DATE_FORMAT.format(new Date(featured.publishedAt))}
                    {featured.authorName ? ` · @${featured.authorName}` : ""}
                  </Txt>
                </View>
                <Txt weight="bold" size={20} style={{ letterSpacing: -0.5 }} numberOfLines={3}>
                  {featured.title}
                </Txt>
                <Txt size={13} tone="muted" style={{ lineHeight: 20 }} numberOfLines={4}>
                  {featured.excerpt}
                </Txt>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingTop: 2 }}>
                  <Txt size={12.5} weight="semibold" tone="primary">
                    Yazıyı oku
                  </Txt>
                  <ArrowUpRight size={14} color={palette.primary} />
                </View>
              </Card>
            </Touch>
          ) : null}

          {rest.length > 0 ? (
            <View style={{ gap: space.sm }}>
              {rest.map((post) => (
                <Touch
                  key={post.slug}
                  onPress={() => router.push(`/blog/${post.slug}`)}
                  scaleOnPress={false}
                  accessibilityLabel={post.title}
                >
                  <Card style={{ gap: 4 }}>
                    <Txt size={10.5} weight="semibold" tone="muted">
                      {DATE_FORMAT.format(new Date(post.publishedAt))}
                      {post.authorName ? ` · @${post.authorName}` : ""}
                    </Txt>
                    <Txt weight="semibold" size={15.5} numberOfLines={2} style={{ letterSpacing: -0.3 }}>
                      {post.title}
                    </Txt>
                    <Txt size={12.5} tone="muted" numberOfLines={3} style={{ lineHeight: 19 }}>
                      {post.excerpt}
                    </Txt>
                  </Card>
                </Touch>
              ))}
            </View>
          ) : null}

          <View style={styles.footer}>
            <Newspaper size={13} color={palette.mutedForeground} />
            <Txt size={11} tone="muted">
              Yazılar yayınlandığı anda burada görünür.
            </Txt>
          </View>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  metaRow: { flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  footer: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: space.sm },
});
