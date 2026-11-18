import { useFocusEffect } from "expo-router";
import { Bug, FileWarning, ShieldAlert } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { api, errorMessage } from "../../src/api";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { usePalette, useRemote, useSession, useToast } from "../../src/state";
import { radius, space } from "../../src/theme";
import { Badge, Button, Card, Chip, EmptyState, Skeleton, Txt } from "../../src/ui";

/**
 * Raporlar & talepler — yönetim kuyruklarının native hâli.
 *
 * Üç kuyruk aynı ekranda sekmelenir: topluluk raporları, DMCA talepleri ve hata bildirimleri.
 * İşlemler web'in kendi uçlarına gider (`/api/admin/reports/[id]/resolve`,
 * `/api/admin/dmca/[id]/resolve`, `/api/admin/bug-reports/[id]`); yetki her istekte sunucuda
 * yeniden denetlenir, içerik kaldırma ayrıca `content.remove` izni ister.
 */

type Tab = "reports" | "dmca" | "bugs";

const TABS: { id: Tab; label: string; icon: typeof ShieldAlert }[] = [
  { id: "reports", label: "Raporlar", icon: ShieldAlert },
  { id: "dmca", label: "DMCA", icon: FileWarning },
  { id: "bugs", label: "Hatalar", icon: Bug },
];

const REPORT_REASON_LABELS: Record<string, string> = {
  spam: "Spam",
  harassment: "Taciz veya zorbalık",
  hate_speech: "Nefret söylemi",
  sexual_content: "Cinsel içerik",
  spoiler_unmarked: "İşaretlenmemiş spoiler",
  impersonation: "Taklit hesap",
  copyright: "Telif hakkı ihlali",
  other: "Diğer",
};

const TARGET_LABELS: Record<string, string> = {
  post: "Gönderi",
  comment: "Yorum",
  user: "Kullanıcı",
  list: "Liste",
};

interface ReportRow {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  note: string | null;
  status: string;
  reporterUsername: string | null;
  createdAt: string;
}

interface DmcaRow {
  id: number;
  complainantName: string;
  complainantEmail: string;
  copyrightedWork: string;
  infringingLocation: string;
  status: string;
  createdAt: string;
}

interface BugRow {
  id: number;
  title: string;
  description: string;
  pageUrl: string;
  appVersion: string | null;
  status: string;
  createdAt: string;
}

interface QueueResponse {
  /** Rapor kuyruğunda `ReportRow[]`, hata kuyruğunda `BugRow[]`. */
  reports?: unknown;
  requests?: DmcaRow[];
}

const DATE_FORMAT = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default function ModerationQueuesScreen() {
  const palette = usePalette();
  const { toast } = useToast();
  const { status } = useSession();
  const [tab, setTab] = useState<Tab>("reports");
  const [busyId, setBusyId] = useState<string | null>(null);

  const path =
    status !== "auth"
      ? null
      : tab === "reports"
        ? "/api/admin/reports?status=pending"
        : tab === "dmca"
          ? "/api/admin/dmca?status=pending"
          : "/api/admin/bug-reports?status=open";

  const remote = useRemote<QueueResponse>(path);
  const reload = remote.reload;

  useFocusEffect(
    useCallback(() => {
      void reload(true);
    }, [reload]),
  );

  const act = async (key: string, run: () => Promise<unknown>, success: string) => {
    setBusyId(key);
    try {
      await run();
      toast(success);
      await reload(true);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const reports: ReportRow[] =
    tab === "reports" ? ((remote.data?.reports as ReportRow[] | undefined) ?? []) : [];
  const bugs: BugRow[] =
    tab === "bugs" ? ((remote.data?.reports as BugRow[] | undefined) ?? []) : [];
  const dmca = remote.data?.requests ?? [];

  return (
    <Page header={<AppHeader title="Raporlar & talepler" subtitle="Yönetim kuyrukları" back />}>
      <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
        {TABS.map((entry) => (
          <Chip
            key={entry.id}
            label={entry.label}
            active={tab === entry.id}
            onPress={() => setTab(entry.id)}
          />
        ))}
      </View>

      {status !== "auth" ? (
        <EmptyState title="Yönetim için giriş yap" text="Kuyruklar yetkili hesaplara açıktır." />
      ) : remote.loading && !remote.data ? (
        <View style={{ gap: space.sm }}>
          <Skeleton height={96} radius={radius.card} />
          <Skeleton height={96} radius={radius.card} />
        </View>
      ) : remote.error ? (
        <Card style={{ gap: space.sm }}>
          <Txt size={13} tone="danger">
            {remote.error}
          </Txt>
          <Button label="Tekrar dene" variant="outline" onPress={() => void reload()} />
        </Card>
      ) : tab === "reports" ? (
        reports.length === 0 ? (
          <EmptyState title="Bekleyen rapor yok" text="Topluluk bildirimleri burada birikir; hepsi işlendi." />
        ) : (
          <View style={{ gap: space.sm }}>
            {reports.map((report) => (
              <Card key={report.id} style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <ShieldAlert size={14} color={palette.destructive} />
                  <Txt size={13} weight="semibold" style={{ flex: 1 }}>
                    {REPORT_REASON_LABELS[report.reason] ?? report.reason}
                  </Txt>
                  <Badge label={TARGET_LABELS[report.targetType] ?? report.targetType} />
                </View>
                <Txt size={11.5} tone="muted" numberOfLines={2}>
                  @{report.reporterUsername ?? "kullanici"} · {DATE_FORMAT.format(new Date(report.createdAt))}
                  {"\n"}
                  Hedef: {report.targetId}
                </Txt>
                {report.note ? (
                  <Txt size={12} style={{ lineHeight: 18 }}>
                    “{report.note}”
                  </Txt>
                ) : null}
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  <Button
                    label="Yoksay"
                    variant="outline"
                    loading={busyId === report.id}
                    onPress={() =>
                      void act(
                        report.id,
                        () =>
                          api(`/api/admin/reports/${report.id}/resolve`, {
                            method: "POST",
                            body: { action: "dismiss" },
                          }),
                        "Rapor yoksayıldı",
                      )
                    }
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="İçeriği kaldır"
                    variant="danger"
                    loading={busyId === report.id}
                    onPress={() =>
                      void act(
                        report.id,
                        () =>
                          api(`/api/admin/reports/${report.id}/resolve`, {
                            method: "POST",
                            body: { action: "remove_content" },
                          }),
                        "İçerik kaldırıldı",
                      )
                    }
                    style={{ flex: 1 }}
                  />
                </View>
              </Card>
            ))}
          </View>
        )
      ) : tab === "dmca" ? (
        dmca.length === 0 ? (
          <EmptyState title="Bekleyen DMCA talebi yok" text="Yeni talepler burada listelenir." />
        ) : (
          <View style={{ gap: space.sm }}>
            {dmca.map((request) => (
              <Card key={request.id} style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <FileWarning size={14} color={palette.mikan} />
                  <Txt size={13} weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
                    {request.complainantName}
                  </Txt>
                  <Txt size={10.5} tone="muted">
                    #{request.id}
                  </Txt>
                </View>
                <Txt size={11.5} tone="muted" numberOfLines={2}>
                  {request.complainantEmail} · {DATE_FORMAT.format(new Date(request.createdAt))}
                </Txt>
                <Txt size={12} style={{ lineHeight: 18 }} numberOfLines={4}>
                  <Txt size={12} weight="semibold">
                    Eser:{" "}
                  </Txt>
                  {request.copyrightedWork}
                  {"\n"}
                  <Txt size={12} weight="semibold">
                    İhlal:{" "}
                  </Txt>
                  {request.infringingLocation}
                </Txt>
                <Button
                  label="Kabul et (kaynakları kapat)"
                  loading={busyId === `dmca-${request.id}`}
                  onPress={() =>
                    void act(
                      `dmca-${request.id}`,
                      () =>
                        api(`/api/admin/dmca/${request.id}/resolve`, {
                          method: "POST",
                          body: { status: "accepted", removeAnime: false },
                        }),
                      "Talep kabul edildi, eşleşen kaynaklar kapatıldı",
                    )
                  }
                  full
                />
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  <Button
                    label="Animeyi de kaldır"
                    variant="danger"
                    loading={busyId === `dmca-${request.id}`}
                    onPress={() =>
                      void act(
                        `dmca-${request.id}`,
                        () =>
                          api(`/api/admin/dmca/${request.id}/resolve`, {
                            method: "POST",
                            body: { status: "accepted", removeAnime: true },
                          }),
                        "Talep kabul edildi, anime kaldırıldı",
                      )
                    }
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Reddet"
                    variant="outline"
                    loading={busyId === `dmca-${request.id}`}
                    onPress={() =>
                      void act(
                        `dmca-${request.id}`,
                        () =>
                          api(`/api/admin/dmca/${request.id}/resolve`, {
                            method: "POST",
                            body: { status: "rejected" },
                          }),
                        "Talep reddedildi",
                      )
                    }
                    style={{ flex: 1 }}
                  />
                </View>
              </Card>
            ))}
          </View>
        )
      ) : bugs.length === 0 ? (
        <EmptyState title="Açık hata bildirimi yok" text="Yeni bildirimler burada listelenir." />
      ) : (
        <View style={{ gap: space.sm }}>
          {bugs.map((report) => (
            <Card key={report.id} style={{ gap: space.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Bug size={14} color={palette.primary} />
                <Txt size={13} weight="semibold" style={{ flex: 1 }} numberOfLines={2}>
                  {report.title}
                </Txt>
              </View>
              <Txt size={11.5} tone="muted" numberOfLines={1}>
                {DATE_FORMAT.format(new Date(report.createdAt))}
                {report.appVersion ? ` · ${report.appVersion}` : ""} · {report.pageUrl}
              </Txt>
              <Txt size={12} style={{ lineHeight: 18 }} numberOfLines={5}>
                {report.description}
              </Txt>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Button
                  label="İnceleniyor"
                  variant="outline"
                  loading={busyId === `bug-${report.id}`}
                  onPress={() =>
                    void act(
                      `bug-${report.id}`,
                      () =>
                        api(`/api/admin/bug-reports/${report.id}`, {
                          method: "PATCH",
                          body: { status: "triaged" },
                        }),
                      "Bildirim inceleniyor olarak işaretlendi",
                    )
                  }
                  style={{ flex: 1 }}
                />
                <Button
                  label="Çözüldü"
                  loading={busyId === `bug-${report.id}`}
                  onPress={() =>
                    void act(
                      `bug-${report.id}`,
                      () =>
                        api(`/api/admin/bug-reports/${report.id}`, {
                          method: "PATCH",
                          body: { status: "resolved" },
                        }),
                      "Bildirim çözüldü olarak kapatıldı",
                    )
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ))}
        </View>
      )}

      <Txt size={10.5} tone="muted">
        Yetki her istekte sunucuda denetlenir. İçerik kaldırma “content.remove” izni ister;
        işlemler denetim günlüğüne yazılır.
      </Txt>
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
});
