import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Globe,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { api, errorMessage, mediaUrl } from "../../src/api";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { usePalette, useRemote, useToast } from "../../src/state";
import { radius, space } from "../../src/theme";
import type { AnimeCard } from "../../src/types";
import {
  AppSheet,
  Badge,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Field,
  Skeleton,
  Txt,
  Touch,
} from "../../src/ui";

/**
 * Liste detayı — sitenin `/liste/[slug]` sayfasının native karşılığı.
 *
 * Sahibi listeyi yeniden adlandırabilir, görünürlüğünü değiştirebilir, anime ekleyip
 * çıkarabilir ve sıralayabilir. Tüm yazma işlemleri web'in `/api/lists/[id]…` uçlarına gider;
 * ekleme için katalog araması `/api/app/search` üzerinden yapılır.
 */

interface ListItem extends AnimeCard {
  note: string | null;
  position: number;
}

interface ListDetailResponse {
  id: number;
  name: string;
  description: string | null;
  visibility: "private" | "public";
  mine: boolean;
  ownerUsername: string | null;
  items: ListItem[];
}

export default function ListDetailScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { toast } = useToast();
  const params = useLocalSearchParams<{ id: string }>();
  const listId = Number(params.id);

  const remote = useRemote<ListDetailResponse>(
    Number.isFinite(listId) ? `/api/app/lists/${listId}` : null,
  );
  const list = remote.data;

  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<"none" | "edit" | "add" | "delete">("none");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AnimeCard[]>([]);
  const [searching, setSearching] = useState(false);

  const openEdit = () => {
    if (!list) return;
    setName(list.name);
    setDescription(list.description ?? "");
    setVisibility(list.visibility);
    setSheet("edit");
  };

  const saveMeta = async () => {
    setBusy(true);
    try {
      await api(`/api/lists/${listId}`, {
        method: "PATCH",
        body: { name: name.trim(), description: description.trim(), visibility },
      });
      setSheet("none");
      await remote.reload(true);
      toast("Liste güncellendi");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const removeList = async () => {
    setBusy(true);
    try {
      await api(`/api/lists/${listId}`, { method: "DELETE" });
      setSheet("none");
      toast("Liste silindi");
      router.replace("/listelerim");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const search = useCallback(async (value: string) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const data = await api<{ results: AnimeCard[] }>(
        `/api/app/search?type=anime&q=${encodeURIComponent(value.trim())}`,
      );
      setResults(data.results ?? []);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  const add = async (animeId: number) => {
    setBusy(true);
    try {
      await api(`/api/lists/${listId}/items`, { method: "POST", body: { animeId } });
      setSheet("none");
      setQuery("");
      setResults([]);
      await remote.reload(true);
      toast("Listeye eklendi");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (animeId: number) => {
    setBusy(true);
    try {
      await api(`/api/lists/${listId}/items?animeId=${animeId}`, { method: "DELETE" });
      await remote.reload(true);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const move = async (from: number, to: number) => {
    if (!list || to < 0 || to >= list.items.length) return;
    const order = list.items.map((item) => item.id);
    const [moved] = order.splice(from, 1);
    if (moved === undefined) return;
    order.splice(to, 0, moved);
    setBusy(true);
    try {
      await api(`/api/lists/${listId}/items`, { method: "PUT", body: { order } });
      await remote.reload(true);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (remote.loading && !list) {
    return (
      <Page header={<AppHeader title="Liste" back />}>
        <Skeleton height={90} radius={radius.card} />
        <Skeleton height={64} radius={radius.card} />
        <Skeleton height={64} radius={radius.card} />
      </Page>
    );
  }

  if (!list || remote.error) {
    return (
      <Page header={<AppHeader title="Liste" back />}>
        <EmptyState
          title="Liste açılamadı"
          text={remote.error ?? "Bu liste silinmiş ya da görme yetkin yok."}
          actionLabel="Geri dön"
          onAction={() => router.back()}
        />
      </Page>
    );
  }

  return (
    <Page header={<AppHeader title={list.name} subtitle="Liste" back />}>
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Txt weight="bold" size={24} style={{ letterSpacing: -0.7, flex: 1 }} numberOfLines={2}>
            {list.name}
          </Txt>
          <Badge label={list.mine ? "Senin listen" : "Topluluk"} tone={list.mine ? "primary" : "neutral"} />
        </View>
        {list.description ? (
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            {list.description}
          </Txt>
        ) : (
          <Txt size={12.5} tone="muted">
            {list.ownerUsername ? `@${list.ownerUsername} tarafından hazırlandı.` : "SerialAnime listesi."}
          </Txt>
        )}
      </View>

      <Card padded={false}>
        <View style={styles.metaRow}>
          <View style={styles.metaCell}>
            <Txt size={10.5} tone="muted" weight="semibold">
              ANİME
            </Txt>
            <Txt size={16} weight="bold">
              {list.items.length}
            </Txt>
          </View>
          <Divider style={styles.metaDivider} />
          <View style={[styles.metaCell, { flexDirection: "row", gap: 6 }]}>
            {list.visibility === "private" ? (
              <Lock size={14} color={palette.mutedForeground} />
            ) : (
              <Globe size={14} color={palette.mutedForeground} />
            )}
            <Txt size={12.5} tone="muted">
              {list.visibility === "private" ? "Yalnızca ben" : "Herkese açık"}
            </Txt>
          </View>
        </View>
      </Card>

      {list.mine ? (
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button
            label="Anime ekle"
            icon={<Plus size={15} color={palette.primaryForeground} />}
            onPress={() => setSheet("add")}
            style={{ flex: 1 }}
          />
          <Button
            label="Düzenle"
            variant="outline"
            icon={<Pencil size={14} color={palette.foreground} />}
            onPress={openEdit}
            style={{ flex: 1 }}
          />
          <Button
            label="Sil"
            variant="outline"
            icon={<Trash2 size={14} color={palette.destructive} />}
            onPress={() => setSheet("delete")}
          />
        </View>
      ) : null}

      {list.items.length === 0 ? (
        <EmptyState
          title="Liste boş"
          text={
            list.mine
              ? "Katalogdan anime ekleyerek listeyi doldur. Sıralamayı sonra da değiştirebilirsin."
              : "Bu listede görünür anime yok."
          }
          actionLabel={list.mine ? "Anime ekle" : undefined}
          onAction={list.mine ? () => setSheet("add") : undefined}
        />
      ) : (
        <View style={{ gap: space.sm }}>
          {list.items.map((item, index) => (
            <ListItemRow
              key={item.id}
              item={item}
              index={index}
              count={list.items.length}
              editable={list.mine}
              busy={busy}
              onOpen={() => router.push(`/anime/${item.id}`)}
              onRemove={() => void remove(item.id)}
              onMove={(to) => void move(index, to)}
            />
          ))}
        </View>
      )}

      <AppSheet visible={sheet === "add"} onClose={() => setSheet("none")} title="Listeye anime ekle">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Field
            label="Ara"
            value={query}
            onChangeText={(value) => void search(value)}
            placeholder="Anime adı yaz"
            hint="En az iki karakter."
          />
          {searching ? (
            <Txt size={12} tone="muted">
              Aranıyor…
            </Txt>
          ) : null}
          {results.map((anime) => {
            const inList = list.items.some((item) => item.id === anime.id);
            return (
              <Touch
                key={anime.id}
                onPress={() => (inList ? undefined : void add(anime.id))}
                scaleOnPress={false}
                accessibilityLabel={`${anime.title} listeye ekle`}
              >
                <View style={styles.searchRow}>
                  <View style={[styles.thumb, { backgroundColor: palette.muted }]}>
                    {anime.coverUrl ? (
                      <Image
                        source={{ uri: mediaUrl(anime.coverUrl)! }}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                      />
                    ) : null}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt size={13} weight="semibold" numberOfLines={2}>
                      {anime.title}
                    </Txt>
                    <Txt size={11} tone="muted" numberOfLines={1}>
                      {[anime.format, anime.seasonYear, anime.episodes ? `${anime.episodes} bölüm` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </Txt>
                  </View>
                  <Txt size={11.5} weight="semibold" tone={inList ? "muted" : "primary"}>
                    {inList ? "Listede" : "Ekle"}
                  </Txt>
                </View>
              </Touch>
            );
          })}
          {query.trim().length >= 2 && !searching && results.length === 0 ? (
            <Txt size={12.5} tone="muted">
              Sonuç yok. Farklı bir ad dene.
            </Txt>
          ) : null}
        </View>
      </AppSheet>

      <AppSheet visible={sheet === "edit"} onClose={() => setSheet("none")} title="Listeyi düzenle">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Field label="Liste adı" value={name} onChangeText={setName} maxLength={60} autoCapitalize="sentences" />
          <Field
            label="Açıklama"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={500}
            hint={`${description.length}/500`}
          />
          <View style={{ gap: space.sm }}>
            <Txt size={12.5} weight="semibold">
              Görünürlük
            </Txt>
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <Chip label="Yalnızca ben" active={visibility === "private"} onPress={() => setVisibility("private")} />
              <Chip label="Herkese açık" active={visibility === "public"} onPress={() => setVisibility("public")} />
            </View>
          </View>
          <Button label="Kaydet" onPress={saveMeta} loading={busy} full />
        </View>
      </AppSheet>

      <AppSheet visible={sheet === "delete"} onClose={() => setSheet("none")} title="Listeyi sil">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            “{list.name}” ve içindeki {list.items.length} kayıt silinecek. İzleme geçmişin etkilenmez.
          </Txt>
          <Button label="Listeyi sil" variant="danger" onPress={removeList} loading={busy} full />
          <Button label="Vazgeç" variant="ghost" onPress={() => setSheet("none")} full />
        </View>
      </AppSheet>

    </Page>
  );
}

function ListItemRow({
  item,
  index,
  count,
  editable,
  busy,
  onOpen,
  onRemove,
  onMove,
}: {
  item: ListItem;
  index: number;
  count: number;
  editable: boolean;
  busy: boolean;
  onOpen: () => void;
  onRemove: () => void;
  onMove: (to: number) => void;
}) {
  const palette = usePalette();
  return (
    <Card padded={false}>
      <View style={styles.itemRow}>
        <Touch onPress={onOpen} scaleOnPress={false} accessibilityLabel={item.title}>
          <View style={styles.itemMain}>
            <View style={[styles.thumb, { backgroundColor: palette.muted }]}>
              {item.coverUrl ? (
                <Image
                  source={{ uri: mediaUrl(item.coverUrl)! }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
              ) : null}
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Txt size={13.5} weight="semibold" numberOfLines={2}>
                {item.title}
              </Txt>
              <Txt size={11} tone="muted" numberOfLines={1}>
                {[item.format, item.seasonYear, item.episodes ? `${item.episodes} bölüm` : null]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </Txt>
              {item.note ? (
                <Txt size={11.5} tone="muted" numberOfLines={2} style={{ fontStyle: "italic" }}>
                  “{item.note}”
                </Txt>
              ) : null}
            </View>
            <ChevronRight size={15} color={palette.mutedForeground} />
          </View>
        </Touch>

        {editable ? (
          <View style={[styles.itemActions, { borderTopColor: palette.border }]}>
            <Touch
              onPress={() => onMove(index - 1)}
              disabled={index === 0 || busy}
              accessibilityLabel="Yukarı taşı"
            >
              <View style={styles.actionButton}>
                <ArrowUp size={14} color={index === 0 ? palette.mutedForeground : palette.foreground} />
              </View>
            </Touch>
            <Touch
              onPress={() => onMove(index + 1)}
              disabled={index === count - 1 || busy}
              accessibilityLabel="Aşağı taşı"
            >
              <View style={styles.actionButton}>
                <ArrowDown
                  size={14}
                  color={index === count - 1 ? palette.mutedForeground : palette.foreground}
                />
              </View>
            </Touch>
            <View style={{ flex: 1 }} />
            <Touch onPress={onRemove} disabled={busy} accessibilityLabel="Listeden çıkar">
              <View style={styles.actionButton}>
                <Trash2 size={14} color={palette.destructive} />
              </View>
            </Touch>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  metaRow: { flexDirection: "row", alignItems: "center", paddingVertical: space.md },
  metaCell: { flex: 1, alignItems: "center", gap: 2 },
  metaDivider: { width: StyleSheet.hairlineWidth, height: 30 },
  itemRow: { gap: 0 },
  itemMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    minHeight: 72,
  },
  thumb: { width: 46, height: 64, borderRadius: radius.sm, overflow: "hidden" },
  itemActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
  },
  actionButton: { width: 36, height: 34, alignItems: "center", justifyContent: "center" },
  searchRow: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 64 },
});
