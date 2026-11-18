import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { CalendarDays, Clock3, Download, Flame, Share2, Sparkles, Star, Tag } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { getBaseUrl, mediaUrl } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useRemote } from "../src/state";
import { radius, space } from "../src/theme";
import type { AnimeCard } from "../src/types";
import { Badge, Button, Card, EmptyState, Skeleton, Txt, Touch } from "../src/ui";

/**
 * Wrapped — sitenin `/wrapped` sayfasının native karşılığı.
 *
 * Aynı pencere kuralı: yalnızca ayın son 7 gününde açılır ve o anki ayı özetler. Pencere
 * kapalıyken geri sayım gösterilir; özet sunucuda hesaplandığı için veri de istenmez.
 * PNG kartı ve bağlantı paylaşımı web'in kendi adreslerini kullanır.
 */

interface WrappedSummary {
  periodKey: string;
  episodesWatched: number;
  hoursWatched: number;
  topGenre: string | null;
  topAnime: AnimeCard[];
  mostActiveWeekday: number | null;
  streakDays: number;
  xpEarned: number;
  computedAt: string;
}

interface WrappedResponse {
  periodKey: string;
  isOpen: boolean;
  opensAt: string;
  closesAt: string;
  msUntilOpen: number;
  msRemaining: number;
  signedIn: boolean;
  summary: WrappedSummary | null;
}

const WEEKDAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

/** `2026-11` → "Kasım 2026". */
function monthLabel(periodKey: string): string {
  const [year, month] = periodKey.split("-");
  const index = Number(month) - 1;
  return `${MONTHS[index] ?? periodKey} ${year ?? ""}`.trim();
}

function countdown(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days} gün ${hours} saat`;
  if (hours > 0) return `${hours} saat ${minutes} dk`;
  return `${minutes} dakika`;
}

export default function WrappedScreen() {
  const router = useRouter();
  const palette = usePalette();
  const remote = useRemote<WrappedResponse>("/api/wrapped/current");
  const [now, setNow] = useState(() => Date.now());

  const isOpen = remote.data?.isOpen ?? false;

  useEffect(() => {
    if (!remote.data || remote.data.isOpen) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [remote.data]);

  const remaining = useMemo(() => {
    if (!remote.data) return 0;
    if (remote.data.isOpen) return remote.data.msRemaining;
    return Math.max(0, new Date(remote.data.opensAt).getTime() - now);
  }, [remote.data, now]);

  const summary = remote.data?.summary ?? null;

  const share = () => {
    if (!summary) return;
    const url = `${getBaseUrl()}/wrapped`;
    void Share.share({
      message: `${monthLabel(summary.periodKey)} Wrapped — SerialAnime\n${url}`,
    }).catch(() => undefined);
  };

  if (remote.loading && !remote.data) {
    return (
      <Page header={<AppHeader title="Wrapped" subtitle="Aylık özet" back />}>
        <Skeleton height={180} radius={radius.sheet} />
        <Skeleton height={96} radius={radius.card} />
        <Skeleton height={96} radius={radius.card} />
      </Page>
    );
  }

  if (remote.error || !remote.data) {
    return (
      <Page header={<AppHeader title="Wrapped" subtitle="Aylık özet" back />}>
        <EmptyState
          title="Wrapped yüklenemedi"
          text={remote.error ?? "Özet şu an alınamıyor. Biraz sonra tekrar dene."}
          actionLabel="Tekrar dene"
          onAction={() => void remote.reload()}
        />
      </Page>
    );
  }

  return (
    <Page header={<AppHeader title="Wrapped" subtitle="Aylık özet" back />}>
      <View style={{ gap: space.xs }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          {monthLabel(remote.data.periodKey)} Wrapped
        </Txt>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          Ayın son haftasında açılan, izleme alışkanlıklarını anlatan kısa bir özet.
        </Txt>
      </View>

      {!isOpen ? (
        <Card style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <CalendarDays size={16} color={palette.primary} />
            <Txt size={13.5} weight="semibold">
              Pencere kapalı
            </Txt>
            <Badge label="Her ayın son 7 günü" tone="primary" />
          </View>
          <Txt size={24} weight="bold" style={{ letterSpacing: -0.6 }}>
            {countdown(remaining)} kaldı
          </Txt>
          <Txt size={12} tone="muted" style={{ lineHeight: 18 }}>
            Wrapped, ayın son yedi gününde açılır. O gün geldiğinde bu sayfa izlediklerini,
            favorilerini ve serini gösterir.
          </Txt>
        </Card>
      ) : !remote.data.signedIn ? (
        <EmptyState
          title="Wrapped'ını görmek için giriş yap"
          text="Özet senin izleme kayıtlarından hesaplanır; bu yüzden oturum gerekir."
          actionLabel="Giriş yap"
          onAction={() => router.push("/giris")}
        />
      ) : !summary ? (
        <EmptyState
          title="Bu ay için Wrapped'ın yok"
          text="Bu ay tamamlanmış bölüm kaydı bulunmadı. Bir bölüm bitirdiğinde özet oluşur."
          actionLabel="Animelere göz at"
          onAction={() => router.push("/(tabs)/kesfet")}
        />
      ) : (
        <>
          <View style={{ gap: space.md }}>
            <StatCard
              icon={<Sparkles size={15} color={palette.sakura} />}
              label="Tamamlanan bölüm"
              value={String(summary.episodesWatched)}
              hint={
                summary.episodesWatched >= 40
                  ? "Ciddi bir tempo — bu ay ekranın epey ısındı."
                  : summary.episodesWatched >= 15
                    ? "İstikrarlı bir ay geçirdin."
                    : "Az ama öz; her bölümün tadını çıkardın."
              }
            />
            <StatCard
              icon={<Clock3 size={15} color={palette.primary} />}
              label="İzleme süresi"
              value={`${summary.hoursWatched.toFixed(1).replace(".", ",")} saat`}
              hint={`${Math.floor(summary.hoursWatched)} sa ${Math.round((summary.hoursWatched % 1) * 60)} dk`}
            />
            <StatCard
              icon={<Tag size={15} color={palette.mikan} />}
              label="Seni en çok tutan tür"
              value={summary.topGenre ?? "Belirgin bir tür yok"}
              hint={
                summary.topGenre
                  ? "Bu ay en çok bu türden bölüm tamamladın."
                  : "Birkaç bölüm daha izle, türün ortaya çıksın."
              }
            />
            <StatCard
              icon={<Flame size={15} color={palette.mikan} />}
              label="Seri"
              value={`${summary.streakDays} gün üst üste`}
              hint={
                summary.mostActiveWeekday !== null
                  ? `En aktif günün: ${WEEKDAYS[summary.mostActiveWeekday] ?? "—"}`
                  : "Bu ay düzenli bir seri oluşmadı."
              }
            />
            <StatCard
              icon={<Star size={15} color={palette.mikan} />}
              label="Kazanılan XP"
              value={String(summary.xpEarned)}
              hint="Görevler, bölümler ve topluluk katkılarından."
            />
          </View>

          {summary.topAnime.length > 0 ? (
            <Card style={{ gap: space.md }}>
              <Txt size={13.5} weight="semibold">
                Bu ayın favorileri
              </Txt>
              <View style={styles.favorites}>
                {summary.topAnime.slice(0, 3).map((anime) => (
                  <Touch
                    key={anime.id}
                    onPress={() => router.push(`/anime/${anime.id}`)}
                    style={{ flex: 1 }}
                    accessibilityLabel={anime.title}
                  >
                    <View style={{ gap: 6 }}>
                      <View style={[styles.poster, { backgroundColor: palette.muted }]}>
                        {anime.coverUrl ? (
                          <Image
                            source={{ uri: mediaUrl(anime.coverUrl)! }}
                            style={StyleSheet.absoluteFill}
                            contentFit="cover"
                          />
                        ) : null}
                      </View>
                      <Txt size={11} tone="muted" numberOfLines={2}>
                        {anime.title}
                      </Txt>
                    </View>
                  </Touch>
                ))}
              </View>
            </Card>
          ) : null}

          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button
              label="Bağlantıyı paylaş"
              variant="outline"
              icon={<Share2 size={15} color={palette.foreground} />}
              onPress={share}
              style={{ flex: 1 }}
            />
            <Button
              label="PNG indir"
              variant="outline"
              icon={<Download size={15} color={palette.foreground} />}
              onPress={() =>
                void WebBrowser.openBrowserAsync(
                  `${getBaseUrl()}/api/wrapped/${summary.periodKey}/card?indir=1`,
                ).catch(() => undefined)
              }
              style={{ flex: 1 }}
            />
          </View>
        </>
      )}
    </Page>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        {icon}
        <Txt size={11} weight="semibold" tone="muted" style={{ letterSpacing: 0.4 }}>
          {label.toLocaleUpperCase("tr")}
        </Txt>
      </View>
      <Txt size={26} weight="bold" style={{ letterSpacing: -0.7 }}>
        {value}
      </Txt>
      {hint ? (
        <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
          {hint}
        </Txt>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  favorites: { flexDirection: "row", gap: space.sm },
  poster: { aspectRatio: 2 / 3, borderRadius: radius.card, overflow: "hidden" },
});
