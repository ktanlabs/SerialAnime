import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Share2 } from "lucide-react-native";
import React from "react";
import { Share, StyleSheet, View } from "react-native";
import { getBaseUrl } from "../../src/api";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { usePalette, useRemote } from "../../src/state";
import { radius, space } from "../../src/theme";
import { Badge, Button, Card, EmptyState, Skeleton, Txt } from "../../src/ui";

/**
 * Blog yazısı — sitenin `/blog/[slug]` sayfasının native karşılığı.
 *
 * Gövde Markdown olarak yazılır (başlık, liste, bağlantı, kalın). Tam bir Markdown motoru
 * eklemek yerine blogda kullanılan sözdizimi sade bir çözümleyiciyle satır satır çizilir.
 */

interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  publishedAt: string;
  updatedAt: string;
  authorName: string | null;
}

const DATE_FORMAT = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Istanbul",
});

/** `**kalın**` / `[metin](adres)` işaretlerini düz metne indirger. */
function plain(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(^|\s)[*_]([^*_]+)[*_]/g, "$1$2");
}

function readingMinutes(body: string): number {
  return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200));
}

export default function BlogPostScreen() {
  const router = useRouter();
  const palette = usePalette();
  const params = useLocalSearchParams<{ slug: string }>();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const remote = useRemote<{ post: BlogPost }>(slug ? `/api/app/blog/${slug}` : null);

  if (remote.loading && !remote.data) {
    return (
      <Page header={<AppHeader title="Yazı" back />}>
        <Skeleton height={28} width="80%" />
        <Skeleton height={16} width="45%" />
        <Skeleton height={220} radius={radius.card} />
      </Page>
    );
  }

  const post = remote.data?.post;

  if (!post || remote.error) {
    return (
      <Page header={<AppHeader title="Yazı" back />}>
        <EmptyState
          title="Yazı bulunamadı"
          text={remote.error ?? "Bu yazı yayından kaldırılmış olabilir."}
          actionLabel="Blog'a dön"
          onAction={() => router.replace("/blog")}
        />
      </Page>
    );
  }

  const blocks = post.body.replace(/\r\n?/g, "\n").split("\n");

  return (
    <Page header={<AppHeader title="Blog" subtitle={DATE_FORMAT.format(new Date(post.publishedAt))} back />}>
      <View style={{ gap: space.sm }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.9, lineHeight: 31 }}>
          {post.title}
        </Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Badge label={DATE_FORMAT.format(new Date(post.publishedAt))} />
          {post.authorName ? <Badge label={`@${post.authorName}`} tone="primary" /> : null}
          <Badge label={`${readingMinutes(post.body)} dk okuma`} />
        </View>
        {post.excerpt ? (
          <Txt size={14} tone="muted" style={{ lineHeight: 21 }}>
            {post.excerpt}
          </Txt>
        ) : null}
      </View>

      <Card style={{ gap: space.sm }}>
        {blocks.map((raw, index) => {
          const line = raw.trimEnd();
          if (line.trim().length === 0) return <View key={`gap-${index}`} style={{ height: 4 }} />;

          if (/^#{1,3}\s/.test(line)) {
            const level = (line.match(/^#+/)?.[0].length ?? 1) as 1 | 2 | 3;
            return (
              <Txt
                key={index}
                weight="bold"
                size={level === 1 ? 20 : level === 2 ? 17.5 : 15.5}
                style={{ letterSpacing: -0.4, paddingTop: 6 }}
              >
                {plain(line.replace(/^#+\s*/, ""))}
              </Txt>
            );
          }

          if (/^>\s/.test(line)) {
            return (
              <View
                key={index}
                style={[styles.quote, { borderLeftColor: palette.primary }]}
              >
                <Txt size={13.5} tone="muted" style={{ lineHeight: 21, fontStyle: "italic" }}>
                  {plain(line.replace(/^>\s*/, ""))}
                </Txt>
              </View>
            );
          }

          if (/^[-*]\s/.test(line)) {
            return (
              <View key={index} style={styles.bullet}>
                <View style={[styles.bulletDot, { backgroundColor: palette.primary }]} />
                <Txt size={13.5} style={{ flex: 1, lineHeight: 21 }}>
                  {plain(line.replace(/^[-*]\s*/, ""))}
                </Txt>
              </View>
            );
          }

          if (/^\d+\.\s/.test(line)) {
            const [, number, text] = /^(\d+)\.\s*(.*)$/.exec(line) ?? [];
            return (
              <View key={index} style={styles.bullet}>
                <Txt size={13} weight="semibold" tone="primary" style={{ minWidth: 18 }}>
                  {number}.
                </Txt>
                <Txt size={13.5} style={{ flex: 1, lineHeight: 21 }}>
                  {plain(text ?? "")}
                </Txt>
              </View>
            );
          }

          return (
            <Txt key={index} size={14} style={{ lineHeight: 22 }}>
              {plain(line)}
            </Txt>
          );
        })}
      </Card>

      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Button
          label="Tüm yazılar"
          variant="outline"
          icon={<ArrowLeft size={15} color={palette.foreground} />}
          onPress={() => router.replace("/blog")}
          style={{ flex: 1 }}
        />
        <Button
          label="Paylaş"
          variant="outline"
          icon={<Share2 size={15} color={palette.foreground} />}
          onPress={() =>
            void Share.share({
              message: `${post.title} · SerialAnime\n${getBaseUrl()}/blog/${post.slug}`,
            }).catch(() => undefined)
          }
          style={{ flex: 1 }}
        />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 3, paddingLeft: space.md, paddingVertical: 2 },
  bullet: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  bulletDot: { width: 5, height: 5, borderRadius: 3, marginTop: 8 },
});
