import { Search, ShieldCheck, UserRound } from "lucide-react-native";
import React, { useState } from "react";
import { View } from "react-native";
import { api, errorMessage } from "../../src/api";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { usePalette, useSession, useToast } from "../../src/state";
import { space } from "../../src/theme";
import { Badge, Button, Card, Chip, EmptyState, Field, Txt } from "../../src/ui";

/**
 * Kullanıcılar & yaptırımlar — yönetim işlemlerinin native hâli.
 *
 * Kullanıcı adıyla arama → geçmiş yaptırımlar (`GET /api/admin/sanctions?username=`) ve yeni
 * yaptırım (`POST /api/admin/sanctions`). Her tür kendi iznini ister: uyarı `users.warn`,
 * susturma `users.mute`, yasaklama `users.ban`. Süre yalnızca geçici yasaklamada sorulur.
 */

type SanctionType = "warn" | "mute" | "temp_ban" | "perma_ban";

const TYPES: { id: SanctionType; label: string }[] = [
  { id: "warn", label: "Uyarı" },
  { id: "mute", label: "Susturma" },
  { id: "temp_ban", label: "Geçici yasak" },
  { id: "perma_ban", label: "Kalıcı yasak" },
];

const TYPE_LABELS: Record<string, string> = {
  warn: "Uyarı",
  mute: "Susturma",
  temp_ban: "Geçici yasaklama",
  perma_ban: "Kalıcı yasaklama",
};

interface SanctionRow {
  id: number;
  type: SanctionType;
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

const DATE_FORMAT = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function ModerationUsersScreen() {
  const palette = usePalette();
  const { toast } = useToast();
  const { status } = useSession();

  const [username, setUsername] = useState("");
  const [lookup, setLookup] = useState<string | null>(null);
  const [rows, setRows] = useState<SanctionRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState<SanctionType>("warn");
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const search = async () => {
    const clean = username.trim().replace(/^@/, "");
    if (clean.length < 2) {
      toast("Kullanıcı adını yaz.");
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ sanctions: SanctionRow[] }>(
        `/api/admin/sanctions?username=${encodeURIComponent(clean)}`,
      );
      setRows(data.sanctions ?? []);
      setLookup(clean);
    } catch (error) {
      setRows(null);
      setLookup(null);
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!lookup) return;
    if (reason.trim().length < 3) {
      toast("Kısa bir gerekçe yaz.");
      return;
    }
    if (type === "temp_ban" && !/^\d{4}-\d{2}-\d{2}$/.test(expiresAt.trim())) {
      toast("Geçici yasak için bitiş tarihini YYYY-AA-GG olarak yaz.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/admin/sanctions", {
        method: "POST",
        body: {
          username: lookup,
          type,
          reason: reason.trim(),
          ...(type === "temp_ban" ? { expiresAt: new Date(`${expiresAt.trim()}T23:59:59`).toISOString() } : {}),
        },
      });
      toast("Yaptırım uygulandı");
      setReason("");
      setExpiresAt("");
      await search();
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page header={<AppHeader title="Kullanıcılar" subtitle="Yaptırımlar" back />}>
      <View style={{ gap: space.xs }}>
        <Txt weight="bold" size={24} style={{ letterSpacing: -0.7 }}>
          Yaptırımlar
        </Txt>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          Kullanıcı adıyla ara, geçmişi gör ve yeni yaptırım uygula. İzin her istekte sunucuda
          denetlenir; işlem denetim günlüğüne yazılır.
        </Txt>
      </View>

      {status !== "auth" ? (
        <EmptyState title="Yönetim için giriş yap" text="Bu bölüm yetkili hesaplara açıktır." />
      ) : (
        <>
          <Card style={{ gap: space.md }}>
            <Field
              label="Kullanıcı adı"
              value={username}
              onChangeText={setUsername}
              placeholder="ornek_kullanici"
              onSubmit={() => void search()}
            />
            <Button
              label="Ara"
              icon={<Search size={15} color={palette.primaryForeground} />}
              onPress={search}
              loading={busy}
              full
            />
          </Card>

          {lookup ? (
            <Card style={{ gap: space.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <UserRound size={15} color={palette.primary} />
                <Txt size={14} weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
                  @{lookup}
                </Txt>
                <Badge label={`${rows?.length ?? 0} kayıt`} />
              </View>
              {(rows ?? []).length === 0 ? (
                <Txt size={12.5} tone="muted">
                  Bu kullanıcıya uygulanmış bir yaptırım yok.
                </Txt>
              ) : (
                (rows ?? []).map((row) => (
                  <View
                    key={row.id}
                    style={{
                      gap: 2,
                      paddingTop: space.sm,
                      borderTopWidth: 1,
                      borderTopColor: palette.border,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                      <Txt size={12.5} weight="semibold" style={{ flex: 1 }}>
                        {TYPE_LABELS[row.type] ?? row.type}
                      </Txt>
                      <Badge
                        label={row.revokedAt ? "kaldırıldı" : row.expiresAt && new Date(row.expiresAt) < new Date() ? "süresi doldu" : "etkin"}
                        tone={row.revokedAt ? "neutral" : "primary"}
                      />
                    </View>
                    <Txt size={11.5} tone="muted">
                      {DATE_FORMAT.format(new Date(row.issuedAt))}
                      {row.expiresAt ? ` · bitiş ${DATE_FORMAT.format(new Date(row.expiresAt))}` : ""}
                    </Txt>
                    <Txt size={12} style={{ lineHeight: 18 }}>
                      {row.reason}
                    </Txt>
                  </View>
                ))
              )}
            </Card>
          ) : null}

          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <ShieldCheck size={15} color={palette.mikan} />
              <Txt size={13.5} weight="semibold">
                Yeni yaptırım
              </Txt>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {TYPES.map((entry) => (
                <Chip
                  key={entry.id}
                  label={entry.label}
                  active={type === entry.id}
                  onPress={() => setType(entry.id)}
                />
              ))}
            </View>
            <Field
              label="Gerekçe"
              value={reason}
              onChangeText={setReason}
              placeholder="Kısa ve somut bir gerekçe"
              multiline
              maxLength={300}
              hint={`${reason.length}/300`}
            />
            {type === "temp_ban" ? (
              <Field
                label="Bitiş tarihi"
                value={expiresAt}
                onChangeText={setExpiresAt}
                placeholder="2026-12-31"
                hint="YYYY-AA-GG · o günün sonuna kadar"
              />
            ) : null}
            <Button
              label="Yaptırımı uygula"
              onPress={apply}
              loading={busy}
              disabled={!lookup}
              full
            />
            {!lookup ? (
              <Txt size={11} tone="muted">
                Önce kullanıcıyı ara; yaptırım bulunan hesaba uygulanır.
              </Txt>
            ) : null}
          </Card>
        </>
      )}
    </Page>
  );
}
