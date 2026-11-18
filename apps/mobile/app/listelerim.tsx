import { useFocusEffect, useRouter } from "expo-router";
import { ChevronRight, Globe, ListPlus, Lock, Plus, Trash2 } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { api, errorMessage } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { SectionBlock } from "../src/section";
import { usePalette, useRemote, useSession, useToast } from "../src/state";
import { radius, space } from "../src/theme";
import {
  AppSheet,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Field,
  Skeleton,
  Txt,
  Touch,
} from "../src/ui";

/**
 * Özel listeler — sitenin `/listelerim/listeler` bölümünün native karşılığı.
 *
 * İzleme durumu listesi (kitaplık) ayrı sekmededir; burada kullanıcının kendi kurduğu,
 * adlandırdığı ve isterse herkese açtığı listeler yönetilir. Oluşturma/silme web'in
 * `/api/lists` uçlarına gider: aynı doğrulama, aynı limitler.
 */

interface ListSummary {
  id: number;
  name: string;
  description: string | null;
  visibility: "private" | "public";
  itemCount: number;
  updatedAt: string;
}

type Visibility = ListSummary["visibility"];

const VISIBILITY: { id: Visibility; label: string }[] = [
  { id: "private", label: "Yalnızca ben" },
  { id: "public", label: "Herkese açık" },
];

const VISIBILITY_LABEL: Record<Visibility, string> = {
  private: "Yalnızca ben",
  public: "Herkese açık",
};

const DATE_FORMAT = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export default function ListsScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { toast } = useToast();

  const remote = useRemote<{ lists: ListSummary[] }>(status === "auth" ? "/api/lists" : null);
  const [refreshing, setRefreshing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<ListSummary | null>(null);

  const reload = remote.reload;
  useFocusEffect(
    useCallback(() => {
      if (status === "auth") void reload(true);
    }, [reload, status]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  const create = async () => {
    if (name.trim().length < 2) {
      toast("Listeye en az iki karakterlik bir ad ver.");
      return;
    }
    setBusy(true);
    try {
      const created = await api<{ id: number; name: string }>("/api/lists", {
        method: "POST",
        body: {
          name: name.trim(),
          description: description.trim(),
          visibility,
        },
      });
      setCreateOpen(false);
      setName("");
      setDescription("");
      setVisibility("private");
      await reload(true);
      toast(`“${created.name}” oluşturuldu`);
      router.push(`/liste/${created.id}`);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (list: ListSummary) => {
    setBusy(true);
    try {
      await api(`/api/lists/${list.id}`, { method: "DELETE" });
      setDeleting(null);
      await reload(true);
      toast("Liste silindi");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const lists = remote.data?.lists ?? [];

  return (
    <Page
      header={<AppHeader title="Listelerim" subtitle="Kendi listelerin" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <View style={{ gap: space.xs }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          Özel listeler
        </Txt>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          İzleme durumun kitaplık sekmesinde; burada kendi seçkilerini kur, sırala ve paylaş.
        </Txt>
      </View>

      {status !== "auth" ? (
        <>
          <EmptyState
            title="Listelerin için giriş yap"
            text="Kendi listelerini oluşturmak, sıralamak ve istersen herkese açmak için hesabına giriş yap."
            actionLabel="Giriş yap"
            onAction={() => router.push("/giris")}
          />
          <Button label="Ücretsiz hesap aç" variant="outline" onPress={() => router.push("/kayit")} full />
        </>
      ) : (
        <>
          <Button
            label="Yeni liste oluştur"
            icon={<Plus size={15} color={palette.primaryForeground} />}
            onPress={() => setCreateOpen(true)}
            full
          />

          {remote.loading && !remote.data ? (
            <View style={{ gap: space.sm }}>
              <Skeleton height={72} radius={radius.card} />
              <Skeleton height={72} radius={radius.card} />
            </View>
          ) : remote.error ? (
            <Card>
              <Txt size={13} tone="danger">
                {remote.error}
              </Txt>
              <Button label="Tekrar dene" variant="outline" onPress={() => void reload()} />
            </Card>
          ) : lists.length === 0 ? (
            <EmptyState
              title="Henüz listen yok"
              text="Bir anime sayfasındaki “Listeye ekle” ile başla ya da buradan yeni bir liste oluştur."
              actionLabel="Liste oluştur"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <SectionBlock index="01" title="Listelerin" hint={`${lists.length} liste`} accent="sakura">
              {lists.map((list, index) => (
                <View key={list.id}>
                  {index > 0 ? <Divider style={{ marginBottom: space.sm }} /> : null}
                  <Touch
                    onPress={() => router.push(`/liste/${list.id}`)}
                    scaleOnPress={false}
                    accessibilityLabel={`${list.name}, ${list.itemCount} anime`}
                  >
                    <View style={styles.row}>
                      <View
                        style={[
                          styles.icon,
                          { backgroundColor: palette.accent, borderColor: palette.border },
                        ]}
                      >
                        {list.visibility === "private" ? (
                          <Lock size={14} color={palette.accentForeground} />
                        ) : (
                          <Globe size={14} color={palette.accentForeground} />
                        )}
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                        <Txt size={14} weight="semibold" numberOfLines={1}>
                          {list.name}
                        </Txt>
                        <Txt size={11.5} tone="muted" numberOfLines={1}>
                          {list.itemCount} anime · {VISIBILITY_LABEL[list.visibility]} ·{" "}
                          {DATE_FORMAT.format(new Date(list.updatedAt))}
                        </Txt>
                      </View>
                      <Touch
                        onPress={() => setDeleting(list)}
                        accessibilityLabel={`${list.name} listesini sil`}
                        hitSlop={8}
                      >
                        <View style={styles.trash}>
                          <Trash2 size={15} color={palette.mutedForeground} />
                        </View>
                      </Touch>
                      <ChevronRight size={16} color={palette.mutedForeground} />
                    </View>
                  </Touch>
                </View>
              ))}
            </SectionBlock>
          )}
        </>
      )}

      <AppSheet visible={createOpen} onClose={() => setCreateOpen(false)} title="Yeni liste">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Field
            label="Liste adı"
            value={name}
            onChangeText={setName}
            placeholder="Örn. Kış sezonu favorileri"
            maxLength={60}
            autoCapitalize="sentences"
          />
          <Field
            label="Açıklama"
            value={description}
            onChangeText={setDescription}
            placeholder="İsteğe bağlı kısa bir not"
            multiline
            maxLength={280}
            hint={`${description.length}/280`}
          />
          <View style={{ gap: space.sm }}>
            <Txt size={12.5} weight="semibold">
              Kimler görebilir?
            </Txt>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {VISIBILITY.map((entry) => (
                <Chip
                  key={entry.id}
                  label={entry.label}
                  active={visibility === entry.id}
                  onPress={() => setVisibility(entry.id)}
                />
              ))}
            </View>
          </View>
          <Button label="Oluştur" onPress={create} loading={busy} full />
        </View>
      </AppSheet>

      <AppSheet
        visible={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Listeyi sil"
      >
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            “{deleting?.name}” listesi ve içindeki {deleting?.itemCount ?? 0} kayıt silinecek.
            Animelerin kendisi ve izleme geçmişin etkilenmez.
          </Txt>
          <Button
            label="Listeyi sil"
            variant="danger"
            loading={busy}
            onPress={() => (deleting ? remove(deleting) : undefined)}
            full
          />
          <Button label="Vazgeç" variant="ghost" onPress={() => setDeleting(null)} full />
        </View>
      </AppSheet>

      <Touch onPress={() => router.push("/(tabs)/kitaplik")} scaleOnPress={false}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <ListPlus size={16} color={palette.primary} />
          <View style={{ flex: 1 }}>
            <Txt size={13} weight="semibold">
              İzleme listem
            </Txt>
            <Txt size={11.5} tone="muted">
              İzliyorum, bitirdim, planlıyorum filtreleri
            </Txt>
          </View>
          <ChevronRight size={15} color={palette.mutedForeground} />
        </Card>
      </Touch>
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 52 },
  icon: {
    width: 32,
    height: 32,
    borderRadius: radius.field,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  trash: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
});
