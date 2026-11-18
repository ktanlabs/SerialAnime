import { useRouter } from "expo-router";
import { CheckCircle2, Flame, Trophy } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { SectionBlock, type SectionAccent } from "../src/section";
import { usePalette, useRemote, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import { Button, Card, ProgressBar, Skeleton, Txt } from "../src/ui";

/**
 * Görevler — web'deki `/gorevler` sayfasının native karşılığı.
 * Aynı `/api/quests` ucu besliyor: ilerleme sunucuda yazılır, burada yalnızca gösterilir.
 */

interface Quest {
  id: string;
  kind: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
}

const KIND_LABEL: Record<string, string> = {
  daily: "Günlük görevler",
  weekly: "Haftalık görevler",
  season: "Sezonluk görevler",
  seasonly: "Sezonluk görevler",
  all: "Kalıcı görevler",
};

const KIND_ACCENT: Record<string, SectionAccent> = {
  daily: "mikan",
  weekly: "primary",
  season: "sakura",
};

export default function QuestsScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { data, loading, reload } = useRemote<{ quests: Quest[] }>(
    status === "auth" ? "/api/quests" : null,
  );
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  const quests = data?.quests ?? [];
  const groups = ["daily", "weekly", "season", "all"].filter((kind) =>
    quests.some((quest) => quest.kind === kind),
  );
  const completed = quests.filter((quest) => quest.completed).length;
  let index = 0;

  return (
    <Page
      header={<AppHeader title="Görevler" subtitle="XP ve Sakura kazan" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {status !== "auth" ? (
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Trophy size={18} color={palette.primary} />
            <Txt weight="semibold" size={16}>
              Görevler hesabına bağlı
            </Txt>
          </View>
          <Txt tone="muted" size={13}>
            İlerleme, seriler ve kazandığın Sakura hesabında saklanır. Giriş yaptıktan sonra bu sayfa açılır.
          </Txt>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button label="Giriş yap" onPress={() => router.push("/giris")} />
            <Button label="Hesap aç" variant="outline" onPress={() => router.push("/kayit")} />
          </View>
        </Card>
      ) : loading && !data ? (
        <View style={{ gap: space.md }}>
          <Skeleton height={92} radius={radius.card} />
          <Skeleton height={92} radius={radius.card} />
          <Skeleton height={92} radius={radius.card} />
        </View>
      ) : quests.length === 0 ? (
        <Card>
          <Txt weight="semibold" size={15}>
            Şu an açık görev yok
          </Txt>
          <Txt tone="muted" size={13} style={{ marginTop: 4 }}>
            Yeni görevler dönem başladığında burada görünür.
          </Txt>
        </Card>
      ) : (
        <>
          <Card style={{ gap: space.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Flame size={17} color={palette.mikan} />
              <Txt size={13} weight="semibold">
                {completed} / {quests.length} görev tamamlandı
              </Txt>
            </View>
            <ProgressBar value={quests.length ? (completed / quests.length) * 100 : 0} height={6} />
          </Card>

          {groups.map((kind) => (
            <SectionBlock
              key={kind}
              index={String((index += 1)).padStart(2, "0")}
              title={KIND_LABEL[kind] ?? "Görevler"}
              accent={KIND_ACCENT[kind] ?? "primary"}
            >
              {quests
                .filter((quest) => quest.kind === kind)
                .map((quest) => {
                  const percent = quest.target > 0 ? Math.min(100, (quest.progress / quest.target) * 100) : 0;
                  return (
                    <View key={quest.id} style={styles.row}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={styles.titleRow}>
                          <Txt size={14} weight="semibold" numberOfLines={1} style={{ flex: 1 }}>
                            {quest.title}
                          </Txt>
                          {quest.completed ? (
                            <CheckCircle2 size={16} color={palette.success} strokeWidth={2.2} />
                          ) : null}
                        </View>
                        <Txt size={12} tone="muted" numberOfLines={2}>
                          {quest.description}
                        </Txt>
                        <ProgressBar value={percent} height={5} />
                        <XpLine
                          progress={quest.progress}
                          target={quest.target}
                          xp={quest.rewardXp}
                          credits={quest.rewardCredits}
                        />
                      </View>
                    </View>
                  );
                })}
            </SectionBlock>
          ))}
        </>
      )}
    </Page>
  );
}

function XpLine({
  progress,
  target,
  xp,
  credits,
}: {
  progress: number;
  target: number;
  xp: number;
  credits: number;
}) {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Txt size={11} tone="muted">
        {Math.min(progress, target)} / {target}
      </Txt>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Txt size={11} weight="semibold" style={{ color: palette.primary }}>
          +{xp} XP
        </Txt>
        {credits > 0 ? (
          <Txt size={11} weight="semibold" style={{ color: palette.mikan }}>
            +{credits} Sakura
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.md },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
});
