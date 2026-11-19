import { useRouter } from "expo-router";
import { Flame, Sparkles, TrendingUp } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { api } from "./api";
import { usePalette, useSession } from "./state";
import { radius, space } from "./theme";
import { IS_TV } from "./tv";
import type { StreakResponse } from "./types";
import { AppSheet, Button, Txt, Touch } from "./ui";

type StreakState = "new" | "active" | "at-risk" | "broken";

interface StreakWelcomePayload {
  day: string;
  summary: StreakResponse;
  state: StreakState;
  nextMilestoneIn: number;
}

/** Web'deki `StreakWelcome` ile aynı metinler; ton uygulama diline uyarlandı. */
const STATE_COPY: Record<StreakState, { title: string; text: string }> = {
  new: { title: "Serin başlıyor", text: "Bugün bir bölüm izle, ilk günü serine ekle." },
  "at-risk": { title: "Serini koru", text: "Bugün henüz izlemedin; gün bitmeden bir bölüm aç." },
  active: { title: "Seri sürüyor", text: "Bugünü tamamladın. Yarın aynı saatte devam et." },
  broken: {
    title: "Yeni bir başlangıç",
    text: "Seri sıfırlandı ama toplam günlerin duruyor. Bugün yeniden başla.",
  },
};

/**
 * Günün ilk açılışında gösterilen seri karşılaması.
 *
 * Gösterim sunucuda güne bağlı işaretlenir (`POST /api/app/streak/welcome`): aynı gün ikinci
 * açılış, ikinci cihaz ya da başka oturum karşılamayı tekrar göstermez. TV yüzeyinde
 * gösterilmez: TV salt izleme yüzeyi ve seri orada bir eylem istemiyor.
 */
export function StreakWelcome() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const [welcome, setWelcome] = useState<StreakWelcomePayload | null>(null);
  const claimed = useRef(false);

  useEffect(() => {
    if (IS_TV || status !== "auth" || claimed.current) return;
    claimed.current = true;
    let alive = true;
    void api<{ welcome: StreakWelcomePayload | null }>("/api/app/streak/welcome", {
      method: "POST",
    })
      .then((data) => {
        if (alive && data.welcome) setWelcome(data.welcome);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [status]);

  const close = useCallback(() => setWelcome(null), []);

  if (!welcome) return null;

  const { summary, state, nextMilestoneIn } = welcome;
  const copy = STATE_COPY[state];
  const flameColor = summary.todayActive ? "#f97316" : palette.mutedForeground;

  return (
    <AppSheet visible title="Günün serisi" onClose={close}>
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View
            style={[
              styles.flameBox,
              {
                backgroundColor: summary.todayActive ? "rgba(249,115,22,0.16)" : palette.muted,
              },
            ]}
          >
            <Flame size={22} color={flameColor} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="bold" size={19} style={{ letterSpacing: -0.3 }}>
              {summary.current > 0 ? `${summary.current} günlük seri` : copy.title}
            </Txt>
            <Txt size={12} tone="muted" style={{ lineHeight: 18 }}>
              {copy.text}
            </Txt>
          </View>
        </View>

        <View style={styles.statsRow}>
          <Stat label="Geçmiş" value={summary.current} />
          <Stat label="En uzun" value={summary.longest} />
          <Stat label="Toplam gün" value={summary.totalDays} />
        </View>

        <View style={styles.weekRow} accessibilityLabel="Son yedi gün">
          {summary.week.map((day) => (
            <View key={day.day} style={styles.weekCell}>
              <View
                style={[
                  styles.weekDot,
                  {
                    backgroundColor: day.active ? "rgba(249,115,22,0.18)" : palette.muted,
                    borderColor: day.today ? "#f97316" : "transparent",
                  },
                ]}
              >
                <Txt
                  size={10}
                  weight="bold"
                  style={{ color: day.active ? "#f97316" : palette.mutedForeground }}
                >
                  {day.active ? "●" : "·"}
                </Txt>
              </View>
              <Txt size={9.5} tone={day.today ? "default" : "muted"}>
                {day.weekday}
              </Txt>
            </View>
          ))}
        </View>

        <View style={styles.milestone}>
          <TrendingUp size={13} color={palette.primary} aria-hidden />
          <Txt size={11.5} tone="muted">
            Sonraki haftalık eşiğe {nextMilestoneIn} gün
          </Txt>
        </View>

        <Button
          label="Devam et"
          full
          icon={<Sparkles size={15} color={palette.primaryForeground} />}
          onPress={close}
        />
        <Touch
          onPress={() => {
            close();
            router.push("/gorevler");
          }}
          accessibilityLabel="Günün görevlerine bak"
        >
          <Txt size={12.5} tone="muted" align="center">
            Günün görevlerine bak
          </Txt>
        </Touch>
      </View>
    </AppSheet>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  const palette = usePalette();
  return (
    <View style={[styles.stat, { backgroundColor: palette.muted }]}>
      <Txt size={10} tone="muted" weight="medium">
        {label}
      </Txt>
      <Txt size={17} weight="bold">
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  flameBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: { flexDirection: "row", gap: space.sm },
  stat: {
    flex: 1,
    alignItems: "center",
    gap: 1,
    borderRadius: radius.field,
    paddingVertical: space.sm,
  },
  weekRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  weekCell: { flex: 1, alignItems: "center", gap: 3 },
  weekDot: {
    width: "100%",
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  milestone: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
});
