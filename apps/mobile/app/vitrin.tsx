import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { ArrowDown, ArrowUp, Check, Link2, ListVideo, Sparkles, Trash2 } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { api, errorMessage, mediaUrl } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useRemote, useSession, useToast } from "../src/state";
import { radius, space } from "../src/theme";
import { Button, Card, Chip, Divider, Field, Txt, Touch } from "../src/ui";

/**
 * Vitrin düzenleyici — web'in `/ayarlar?bolum=profil` ekranındaki düzenleyicinin mobil karşılığı.
 * Kurallar sunucuda: en fazla üç anime, üç rozet ve dört bağlantı; sabitlenen liste herkese açık
 * olmalı. Buradaki sınırlar yalnızca düğmeleri erkenden kapatır, karar sunucunundur.
 */

const ANIME_LIMIT = 3;
const BADGE_LIMIT = 3;
const LINK_LIMIT = 4;

const LINK_LABELS = [
  { id: "website", text: "Web sitesi", placeholder: "https://ornek.com" },
  { id: "x", text: "X", placeholder: "https://x.com/kullanici" },
  { id: "instagram", text: "Instagram", placeholder: "https://instagram.com/kullanici" },
  { id: "youtube", text: "YouTube", placeholder: "https://youtube.com/@kanal" },
  { id: "tiktok", text: "TikTok", placeholder: "https://tiktok.com/@kullanici" },
  { id: "anilist", text: "AniList", placeholder: "https://anilist.co/user/kullanici" },
  { id: "myanimelist", text: "MyAnimeList", placeholder: "https://myanimelist.net/profile/kullanici" },
] as const;

type LinkLabel = (typeof LINK_LABELS)[number]["id"];

interface ShowcaseResponse {
  selection: { animeIds: number[]; listId: number | null; badgeIds: string[] };
  links: { label: LinkLabel; url: string }[];
  library: { id: number; title: string; coverUrl: string | null }[];
  lists: { id: number; name: string; itemCount: number; visibility: string }[];
  badges: { id: string; title: string; description: string; rarity: string; symbol: string }[];
}

export default function ShowcaseScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { toast } = useToast();
  const remote = useRemote<ShowcaseResponse>(status === "auth" ? "/api/app/showcase" : null);

  const [animeIds, setAnimeIds] = useState<number[]>([]);
  const [badgeIds, setBadgeIds] = useState<string[]>([]);
  const [listId, setListId] = useState<number | null>(null);
  const [links, setLinks] = useState<{ label: LinkLabel; url: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    if (!remote.data) return;
    setAnimeIds(remote.data.selection.animeIds);
    setBadgeIds(remote.data.selection.badgeIds);
    setListId(remote.data.selection.listId);
    setLinks(remote.data.links);
  }, [remote.data]);

  const publicLists = useMemo(
    () => (remote.data?.lists ?? []).filter((list) => list.visibility === "public"),
    [remote.data],
  );

  const toggleAnime = useCallback((id: number) => {
    setAnimeIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : current.length >= ANIME_LIMIT ? current : [...current, id],
    );
  }, []);

  /** Seçili öğeyi bir sıra kaydırır; uçlarda hiçbir şey değişmez. */
  const moveIn = <T,>(list: T[], index: number, direction: -1 | 1): T[] => {
    const target = index + direction;
    if (index < 0 || target < 0 || target >= list.length) return list;
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    return next;
  };

  const toggleBadge = useCallback((id: string) => {
    setBadgeIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : current.length >= BADGE_LIMIT ? current : [...current, id],
    );
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api("/api/app/showcase", {
        method: "POST",
        body: {
          animeIds,
          badgeIds,
          listId,
          links: links.filter((link) => link.url.trim().length > 0),
        },
      });
      toast("Vitrin kaydedildi");
      router.back();
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const unusedLabels = LINK_LABELS.filter((entry) => !links.some((link) => link.label === entry.id));

  return (
    <Page header={<AppHeader title="Vitrin" subtitle="Profilinde öne çıkanlar" />}>
      {status !== "auth" ? (
        <Card>
          <Txt size={13} tone="muted">
            Vitrini düzenlemek için giriş yap.
          </Txt>
          <Button label="Giriş yap" onPress={() => router.push("/giris")} />
        </Card>
      ) : remote.loading && !remote.data ? (
        <View style={{ paddingVertical: space.xl, alignItems: "center" }}>
          <ActivityIndicator color={palette.primary} />
        </View>
      ) : remote.error && !remote.data ? (
        <Card>
          <Txt size={13} tone="muted">
            {remote.error}
          </Txt>
          <Button label="Tekrar dene" variant="outline" onPress={() => void remote.reload()} />
        </Card>
      ) : remote.data ? (
        <>
          <Card style={{ gap: space.md }}>
            <View style={styles.titleRow}>
              <Sparkles size={15} color={palette.mikan} strokeWidth={2} />
              <Txt size={13.5} weight="semibold">
                Animeler
              </Txt>
              <Txt size={11.5} tone="muted" style={{ marginLeft: "auto" }}>
                {animeIds.length}/{ANIME_LIMIT}
              </Txt>
            </View>
            <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
              Kütüphanenden en fazla üç başlık seç. Seçim sırası vitrindeki sıradır.
            </Txt>
            {remote.data.library.length === 0 ? (
              <Txt size={12.5} tone="muted">
                Vitrin için önce kütüphanene anime ekle.
              </Txt>
            ) : (
              <View style={{ gap: space.sm }}>
                {remote.data.library.map((item) => {
                  const order = animeIds.indexOf(item.id);
                  const cover = mediaUrl(item.coverUrl);
                  return (
                    <Touch
                      key={item.id}
                      onPress={() => toggleAnime(item.id)}
                      accessibilityLabel={item.title}
                    >
                      <View style={[styles.row, { borderColor: palette.border }]}>
                        <View style={[styles.thumb, { backgroundColor: palette.muted }]}>
                          {cover ? (
                            <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
                          ) : null}
                        </View>
                        <Txt size={13} numberOfLines={2} style={{ flex: 1 }}>
                          {item.title}
                        </Txt>
                        {order >= 0 ? (
                          <View style={styles.orderButtons}>
                            <Touch
                              onPress={() => setAnimeIds((current) => moveIn(current, order, -1))}
                              disabled={order === 0}
                              accessibilityLabel="Vitrinde yukarı taşı"
                            >
                              <ArrowUp size={14} color={order === 0 ? palette.surface3 : palette.mutedForeground} />
                            </Touch>
                            <Touch
                              onPress={() => setAnimeIds((current) => moveIn(current, order, 1))}
                              disabled={order === animeIds.length - 1}
                              accessibilityLabel="Vitrinde aşağı taşı"
                            >
                              <ArrowDown
                                size={14}
                                color={
                                  order === animeIds.length - 1
                                    ? palette.surface3
                                    : palette.mutedForeground
                                }
                              />
                            </Touch>
                          </View>
                        ) : null}
                        <SelectionMark active={order >= 0} order={order} />
                      </View>
                    </Touch>
                  );
                })}
              </View>
            )}
          </Card>

          <Card style={{ gap: space.md }}>
            <View style={styles.titleRow}>
              <ListVideo size={15} color={palette.mutedForeground} />
              <Txt size={13.5} weight="semibold">
                Sabitlenmiş liste
              </Txt>
            </View>
            <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
              Yalnızca herkese açık listeler sabitlenebilir. Sabitlemeyi kaldırmak için tekrar dokun.
            </Txt>
            {publicLists.length === 0 ? (
              <Txt size={12.5} tone="muted">
                Herkese açık listen yok.
              </Txt>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {publicLists.map((list) => (
                  <Chip
                    key={list.id}
                    label={`${list.name} · ${list.itemCount}`}
                    active={listId === list.id}
                    onPress={() => setListId((current) => (current === list.id ? null : list.id))}
                  />
                ))}
              </View>
            )}
          </Card>

          <Card style={{ gap: space.md }}>
            <View style={styles.titleRow}>
              <Check size={15} color={palette.success} />
              <Txt size={13.5} weight="semibold">
                Rozetler
              </Txt>
              <Txt size={11.5} tone="muted" style={{ marginLeft: "auto" }}>
                {badgeIds.length}/{BADGE_LIMIT}
              </Txt>
            </View>
            {remote.data.badges.length === 0 ? (
              <Txt size={12.5} tone="muted">
                Henüz rozet kazanmadın.
              </Txt>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {remote.data.badges.map((badge) => (
                  <Chip
                    key={badge.id}
                    label={`${badge.symbol} ${badge.title}`}
                    active={badgeIds.includes(badge.id)}
                    onPress={() => toggleBadge(badge.id)}
                  />
                ))}
              </View>
            )}
          </Card>

          <Card style={{ gap: space.md }}>
            <View style={styles.titleRow}>
              <Link2 size={15} color={palette.mutedForeground} />
              <Txt size={13.5} weight="semibold">
                Bağlantılar
              </Txt>
              <Txt size={11.5} tone="muted" style={{ marginLeft: "auto" }}>
                {links.length}/{LINK_LIMIT}
              </Txt>
            </View>
            {links.map((link, index) => {
              const meta = LINK_LABELS.find((entry) => entry.id === link.label);
              return (
                <View key={link.label} style={{ gap: space.xs }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                    <Txt size={12} weight="semibold" style={{ flex: 1 }}>
                      {meta?.text ?? link.label}
                    </Txt>
                    <Touch
                      onPress={() => setLinks((current) => current.filter((_, i) => i !== index))}
                      accessibilityLabel={`${meta?.text ?? link.label} bağlantısını kaldır`}
                    >
                      <Trash2 size={15} color={palette.destructive} />
                    </Touch>
                  </View>
                  <Field
                    label=""
                    value={link.url}
                    onChangeText={(value: string) =>
                      setLinks((current) => current.map((entry, i) => (i === index ? { ...entry, url: value } : entry)))
                    }
                    placeholder={meta?.placeholder ?? "https://"}
                    keyboardType="url"
                  />
                </View>
              );
            })}
            {addOpen ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {unusedLabels.map((entry) => (
                  <Chip
                    key={entry.id}
                    label={entry.text}
                    onPress={() => {
                      setLinks((current) => [...current, { label: entry.id, url: "" }]);
                      setAddOpen(false);
                    }}
                  />
                ))}
              </View>
            ) : (
              <Button
                label="Bağlantı ekle"
                variant="outline"
                onPress={() => setAddOpen(true)}
                disabled={links.length >= LINK_LIMIT || unusedLabels.length === 0}
              />
            )}
          </Card>

          <Button label="Vitrini kaydet" onPress={() => void save()} loading={saving} full />
          <Divider />
          <Txt size={11} tone="muted" style={{ lineHeight: 17, textAlign: "center" }}>
            Bağlantılar https ile başlamalı. Kaydettiğinde vitrinin tamamı tek istekte yazılır.
          </Txt>
        </>
      ) : null}
    </Page>
  );
}

/** Seçim işareti: seçiliyse sıra numarası görünür, böylece vitrindeki sıra anlaşılır. */
function SelectionMark({ active, order }: { active: boolean; order: number }) {
  const palette = usePalette();
  return (
    <View
      style={[
        styles.mark,
        {
          borderColor: active ? palette.primary : palette.border,
          backgroundColor: active ? palette.primary : "transparent",
        },
      ]}
    >
      {active ? (
        <Txt size={11} weight="bold" style={{ color: palette.primaryForeground }}>
          {order + 1}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  thumb: { width: 34, height: 48, borderRadius: radius.sm, overflow: "hidden" },
  orderButtons: { flexDirection: "row", alignItems: "center", gap: 2, marginRight: 4 },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
