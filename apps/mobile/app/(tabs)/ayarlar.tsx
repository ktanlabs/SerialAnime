import * as Application from "expo-application";
import { File, Paths } from "expo-file-system";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  BellRing,
  Check,
  ChevronRight,
  Download,
  ExternalLink,
  LockKeyhole,
  Palette,
  Play,
  Server,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import { Platform, ScrollView, Share, StyleSheet, Switch, View } from "react-native";
import { SERVER_URL, api, errorMessage, getBaseUrl, mediaUrl } from "../../src/api";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { usePalette, useSession, useTheme, useToast } from "../../src/state";
import { font, radius, space } from "../../src/theme";
import {
  AppSheet,
  Avatar,
  Button,
  Card,
  Chip,
  Divider,
  Field,
  Txt,
  Touch,
  bannerColors,
} from "../../src/ui";

const THEMES = [
  { id: "system", label: "Sistem" },
  { id: "light", label: "Açık" },
  { id: "dark", label: "Koyu" },
  { id: "amoled", label: "AMOLED" },
] as const;

type NotificationCategory = "follows" | "likes" | "replies" | "reposts" | "mentions" | "system";

const NOTIFICATION_META: { id: NotificationCategory; title: string; description: string }[] = [
  { id: "follows", title: "Takip", description: "Takip istekleri, yeni takipçiler ve onaylar." },
  { id: "likes", title: "Beğeniler", description: "Gönderilerinin beğenilmesi." },
  { id: "replies", title: "Yanıtlar", description: "Gönderilerine gelen yanıtlar." },
  { id: "reposts", title: "Yeniden paylaşımlar", description: "Gönderilerinin yeniden paylaşılması." },
  { id: "mentions", title: "Bahsetmeler", description: "Bir gönderide @kullanıcı adınla anılman." },
  { id: "system", title: "Sistem", description: "Duyurular, hesap ve moderasyon bildirimleri." },
];

interface SettingsResponse {
  user: {
    id: string;
    name: string;
    username: string | null;
    email: string | null;
    emailVerified: boolean;
    image: string | null;
    bio: string | null;
    isPrivate: boolean;
    showOnlineStatus: boolean;
    wrappedPublic: boolean;
    adultContentEnabled: boolean;
    frozen: boolean;
    createdAt: string | null;
  };
  notifications: Record<NotificationCategory, boolean>;
  player: { autoSkipIntro: boolean; autoplayNextEpisode: boolean };
  mal: { username: string; connectedAt: string } | null;
  bannerKey: string;
  pendingRequests: { requesterId: string; username: string | null; createdAt: string }[];
  avatars: { key: string; name: string; src: string }[];
  banners: { key: string; name: string }[];
}

/**
 * Ayarlar — sitenin `/ayarlar` sayfasının birebir karşılığı.
 *
 * Bölümler web ile aynı: Profil · Görünüm · Oynatıcı · Bildirimler · Gizlilik ve içerik ·
 * Güvenlik · Bağlantılar · Yasal · Tehlikeli bölge. Yazma işlemleri web'in kendi uç noktalarına
 * gider (aynı doğrulama, aynı veri). Sunucu adresi sabittir ve burada değiştirilemez.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { preference, setPreference } = useTheme();
  const { user, safeMode, setSafeMode, signOut, refresh, status } = useSession();
  const { toast } = useToast();

  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<"none" | "freeze" | "delete" | "avatar" | "banner">("none");
  const [confirm, setConfirm] = useState("");
  const [bio, setBio] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [sessionCount, setSessionCount] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    if (status !== "auth") {
      setSettings(null);
      return;
    }
    setLoading(true);
    try {
      const data = await api<SettingsResponse>("/api/app/settings");
      setSettings(data);
      setBio(data.user.bio ?? "");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [status, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (status !== "auth") return;
    api<unknown>("/api/auth/list-sessions")
      .then((data) => {
        if (Array.isArray(data)) return setSessionCount(data.length);
        const rows = (data as { sessions?: unknown[] } | null)?.sessions;
        setSessionCount(Array.isArray(rows) ? rows.length : null);
      })
      .catch(() => setSessionCount(null));
  }, [status]);

  const patch = useCallback(
    async (path: string, body: Record<string, unknown>, success?: string) => {
      setBusy(true);
      try {
        await api(path, { method: "POST", body });
        await load();
        void refresh(true);
        if (success) toast(success);
      } catch (error) {
        toast(errorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [load, refresh, toast],
  );

  const toggleNotification = async (category: NotificationCategory, value: boolean) => {
    if (!settings) return;
    setSettings({
      ...settings,
      notifications: { ...settings.notifications, [category]: value },
    });
    await patch("/api/settings/notifications", { [category]: value });
  };

  const changePassword = async () => {
    if (!currentPassword || newPassword.length < 8) {
      toast("Mevcut şifreni yaz ve en az 8 karakterlik yeni bir şifre seç.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword, newPassword, revokeOtherSessions: true },
      });
      setCurrentPassword("");
      setNewPassword("");
      toast("Şifren güncellendi. Diğer cihazlardaki oturumlar kapatıldı.");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const changeEmail = async () => {
    if (!newEmail.includes("@")) {
      toast("Geçerli bir e-posta adresi yaz.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/change-email", {
        method: "POST",
        body: { newEmail: newEmail.trim(), callbackURL: "/ayarlar" },
      });
      setNewEmail("");
      toast("Onay bağlantısı mevcut e-posta adresine gönderildi.");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async () => {
    setBusy(true);
    try {
      await api("/api/account/delete", { method: "POST", body: { confirmation: confirm } });
      await signOut();
      toast("Hesabın silindi");
      router.replace("/");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Hesap verisini JSON olarak indirir. Web'deki `/api/account/export` aynı yanıtı üretir;
   * mobilde dosya uygulamanın önbelleğine yazılıp sistem paylaşım sayfasına verilir.
   */
  const exportData = async () => {
    setExporting(true);
    try {
      const data = await api<Record<string, unknown>>("/api/account/export");
      const stamp = new Date().toISOString().slice(0, 10);
      const file = new File(Paths.cache, `serialanime-veri-${stamp}.json`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(data, null, 2));
      await Share.share({
        title: "SerialAnime veri dışa aktarma",
        message: `SerialAnime hesap verin (${stamp}).\n${file.uri}`,
        url: file.uri,
      });
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const openWeb = (path: string) => {
    void WebBrowser.openBrowserAsync(`${getBaseUrl()}${path}`).catch(() => undefined);
  };

  const signedIn = status === "auth" && settings;

  return (
    <Page header={<AppHeader title="Ayarlar" subtitle="Hesap, görünüm ve gizlilik" />}>
      {/* ---------------------------------------------------------------- profil */}
      {signedIn ? (
        <Section icon={UserRound} title="Profil" description="Avatarını ve bannerını seç, durum cümlesi yaz.">
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <Avatar uri={settings.user.image} name={settings.user.name} size={52} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt size={14} weight="semibold" numberOfLines={1}>
                {settings.user.name}
              </Txt>
              <Txt size={12} tone="muted" numberOfLines={1}>
                @{settings.user.username ?? "kullanici"}
              </Txt>
            </View>
            <Button label="Değiştir" variant="outline" onPress={() => setSheet("avatar")} />
          </View>

          <Divider />

          <Txt size={12.5} weight="semibold">
            Banner
          </Txt>
          <View
            style={{
              height: 46,
              borderRadius: radius.field,
              backgroundColor: bannerColors(settings.bannerKey)[1],
            }}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {settings.banners.map((banner) => (
              <Chip
                key={banner.key}
                label={banner.name}
                active={settings.bannerKey === banner.key}
                onPress={() =>
                  void patch("/api/profile/banner", { key: banner.key }, "Banner güncellendi")
                }
              />
            ))}
          </View>

          <Divider />

          <Field
            label="Durum"
            value={bio}
            onChangeText={setBio}
            placeholder="Kısa bir durum cümlesi"
            multiline
            maxLength={160}
            hint={`${bio.length}/160`}
          />
          <Button
            label="Durumu kaydet"
            variant="outline"
            onPress={() => void patch("/api/profile/bio", { bio }, "Durum güncellendi")}
            loading={busy}
          />
          <Divider />

          <Touch onPress={() => router.push("/vitrin")} scaleOnPress={false}>
            <View style={styles.linkRow}>
              <Sparkles size={16} color={palette.mikan} />
              <View style={{ flex: 1 }}>
                <Txt size={13.5} weight="medium">
                  Vitrin
                </Txt>
                <Txt size={11.5} tone="muted">
                  Sabitlenen animeler, liste, rozetler ve bağlantılar.
                </Txt>
              </View>
              <ChevronRight size={15} color={palette.mutedForeground} />
            </View>
          </Touch>

          <Touch
            onPress={() => router.push(`/profil/${settings.user.username ?? ""}`)}
            scaleOnPress={false}
          >
            <View style={styles.linkRow}>
              <Txt size={12.5} weight="medium" tone="primary" style={{ flex: 1 }}>
                Herkese açık profilimi gör
              </Txt>
              <ChevronRight size={15} color={palette.primary} />
            </View>
          </Touch>
        </Section>
      ) : (
        <Section icon={UserRound} title="Hesap" description="Giriş yapınca tüm ayarlar açılır.">
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            Profil, güvenlik, bildirim tercihleri ve gizlilik ayarları hesabına bağlıdır.
          </Txt>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button label="Giriş yap" onPress={() => router.push("/giris")} />
            <Button label="Hesap aç" variant="outline" onPress={() => router.push("/kayit")} />
          </View>
        </Section>
      )}

      {/* ---------------------------------------------------------------- görünüm */}
      <Section icon={Palette} title="Görünüm" description="Tema ve hassas içerik tercihleri.">
        <Txt size={12.5} weight="semibold">
          Tema
        </Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {THEMES.map((entry) => (
            <Chip
              key={entry.id}
              label={entry.label}
              active={preference === entry.id}
              onPress={() => setPreference(entry.id)}
            />
          ))}
        </View>
        <Divider />
        <ToggleRow
          title="Safe Mode"
          description="Ecchi türündeki başlıkları tüm listelerde gizler."
          value={safeMode}
          onValueChange={setSafeMode}
        />
      </Section>

      {/* ---------------------------------------------------------------- oynatıcı */}
      <Section icon={Play} title="Oynatıcı" description="Sarma ve otomatik geçiş davranışı.">
        {signedIn ? (
          <>
            <ToggleRow
              title="Açılışı otomatik atla"
              description="Bölüm açılışı algılandığında atla."
              value={settings.player.autoSkipIntro}
              onValueChange={(value) => void patch("/api/settings/player", { autoSkipIntro: value })}
            />
            <Divider />
            <ToggleRow
              title="Sonraki bölüme geç"
              description="Bölüm bitince sıradaki bölümü aç."
              value={settings.player.autoplayNextEpisode}
              onValueChange={(value) =>
                void patch("/api/settings/player", { autoplayNextEpisode: value })
              }
            />
          </>
        ) : (
          <Txt size={12.5} tone="muted">
            Oynatıcı tercihleri için giriş yap.
          </Txt>
        )}
      </Section>

      {/* ---------------------------------------------------------------- bildirimler */}
      {signedIn ? (
        <Section icon={BellRing} title="Bildirimler" description="Hangi türde bildirim alacaksın.">
          {NOTIFICATION_META.map((entry, index) => (
            <View key={entry.id}>
              {index > 0 ? <Divider /> : null}
              <ToggleRow
                title={entry.title}
                description={entry.description}
                value={settings.notifications[entry.id]}
                onValueChange={(value) => void toggleNotification(entry.id, value)}
              />
            </View>
          ))}
        </Section>
      ) : null}

      {/* ---------------------------------------------------------------- gizlilik */}
      {signedIn ? (
        <Section icon={ShieldCheck} title="Gizlilik ve içerik" description="Profil görünürlüğü ve hassas içerik.">
          <ToggleRow
            title="Gizli hesap"
            description="Gönderilerin yalnızca onaylı takipçilerine görünür."
            value={settings.user.isPrivate}
            onValueChange={(value) => void patch("/api/settings/privacy", { isPrivate: value })}
          />
          <Divider />
          <ToggleRow
            title="Çevrimiçi durumum görünsün"
            description="Kapalıysa kimse çevrimiçi olduğunu görmez."
            value={settings.user.showOnlineStatus}
            onValueChange={(value) =>
              void patch("/api/settings/online-status", { show: value })
            }
          />
          <Divider />
          <ToggleRow
            title="18+ içerik"
            description="Yalnızca yetişkin hesaplarda açılabilir; yaş sunucuda doğrulanır."
            value={settings.user.adultContentEnabled}
            onValueChange={(value) =>
              void patch("/api/settings/adult-content", { enabled: value })
            }
          />
          <Divider />
          <ToggleRow
            title="Wrapped herkese açık olsun"
            description="Aylık özetin profilinde görünür."
            value={settings.user.wrappedPublic}
            onValueChange={(value) =>
              void patch("/api/settings/wrapped-visibility", { public: value })
            }
          />
          {settings.pendingRequests.length > 0 ? (
            <>
              <Divider />
              <Txt size={12} weight="semibold" tone="muted">
                BEKLEYEN TAKİP İSTEKLERİ ({settings.pendingRequests.length})
              </Txt>
              {settings.pendingRequests.slice(0, 6).map((request) => (
                <Txt key={request.requesterId} size={12.5} tone="muted">
                  @{request.username ?? "kullanici"}
                </Txt>
              ))}
              <Txt size={11.5} tone="muted">
                İstekleri profilin üzerinden onaylayabilirsin.
              </Txt>
            </>
          ) : null}
        </Section>
      ) : null}

      {/* ---------------------------------------------------------------- güvenlik */}
      {signedIn ? (
        <Section icon={LockKeyhole} title="Güvenlik" description="E-posta, şifre ve açık oturumlar.">
          <Txt size={12.5} tone="muted">
            E-posta: <Txt size={12.5} weight="semibold">{settings.user.email ?? "—"}</Txt>
            {settings.user.emailVerified ? " · doğrulandı" : " · doğrulanmadı"}
          </Txt>
          <Field
            label="Yeni e-posta adresi"
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder="ornek@eposta.com"
            keyboardType="email-address"
          />
          <Button label="E-postayı değiştir" variant="outline" onPress={changeEmail} loading={busy} />

          <Divider />

          <Field
            label="Mevcut şifre"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secure
          />
          <Field label="Yeni şifre" value={newPassword} onChangeText={setNewPassword} secure hint="En az 8 karakter." />
          <Button label="Şifreyi değiştir" variant="outline" onPress={changePassword} loading={busy} />

          <Divider />

          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View style={{ flex: 1 }}>
              <Txt size={13} weight="medium">
                Açık oturumlar
              </Txt>
              <Txt size={11.5} tone="muted">
                {sessionCount === null ? "Bilinmiyor" : `${sessionCount} cihaz`}
              </Txt>
            </View>
            <Button
              label="Diğerlerini kapat"
              variant="outline"
              onPress={() => void patch("/api/auth/revoke-other-sessions", {}, "Diğer oturumlar kapatıldı")}
            />
          </View>
        </Section>
      ) : null}

      {/* ---------------------------------------------------------------- bağlantılar */}
      {signedIn ? (
        <Section icon={ExternalLink} title="Bağlantılar" description="MyAnimeList eşitlemesi.">
          <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
            {settings.mal
              ? `MyAnimeList hesabın bağlı: ${settings.mal.username}`
              : "MyAnimeList hesabın bağlı değil. Bağlantı, tarayıcıda hesabına giriş yaparak kurulur."}
          </Txt>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button
              label={settings.mal ? "Yeniden bağla" : "Bağla"}
              variant="outline"
              onPress={() => openWeb("/ayarlar?bolum=baglantilar")}
            />
            {settings.mal ? (
              <Button
                label="Bağlantıyı kaldır"
                variant="danger"
                onPress={() =>
                  void api("/api/integrations/mal/disconnect", { method: "POST", body: {} })
                    .then(() => load())
                    .then(() => toast("MyAnimeList bağlantısı kaldırıldı"))
                    .catch((error) => toast(errorMessage(error)))
                }
              />
            ) : null}
          </View>
        </Section>
      ) : null}

      {/* ---------------------------------------------------------------- veri */}
      {signedIn ? (
        <Section icon={Download} title="Veri" description="Hesap verini JSON dosyası olarak indir.">
          <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
            Kütüphanen, gönderilerin, listelerin, rozetlerin ve ayarların tek bir JSON dosyasında
            toplanır. Dosya uygulamanın geçici klasörüne yazılır; paylaşım sayfasından kaydedebilir
            ya da başka bir uygulamaya gönderebilirsin.
          </Txt>
          <Button
            label="Verilerimi indir"
            variant="outline"
            onPress={() => void exportData()}
            loading={exporting}
          />
        </Section>
      ) : null}

      {/* ---------------------------------------------------------------- yasal */}
      <Section icon={Sparkles} title="Yasal ve hakkında" description="Metinler uygulama içinde açılır.">
        <View style={{ gap: 2 }}>
          {[
            { label: "Kullanım Şartları", slug: "sartlar" },
            { label: "Gizlilik Politikası", slug: "gizlilik" },
            { label: "Topluluk Kuralları", slug: "topluluk-kurallari" },
            { label: "Çerezler", slug: "cerezler" },
            { label: "Telif Hakkı (DMCA)", slug: "dmca" },
            { label: "Uygulama hakkında", slug: "hakkinda" },
          ].map((entry) => (
            <Touch
              key={entry.slug}
              onPress={() => router.push(`/hukuk/${entry.slug}`)}
              scaleOnPress={false}
            >
              <View style={styles.linkRow}>
                <Txt size={13} style={{ flex: 1 }}>
                  {entry.label}
                </Txt>
                <ChevronRight size={15} color={palette.mutedForeground} />
              </View>
            </Touch>
          ))}
        </View>
      </Section>

      {/* ---------------------------------------------------------------- tehlikeli */}
      {signedIn ? (
        <Section icon={Snowflake} title="Tehlikeli bölge" description="Hesabı dondur ya da kalıcı olarak sil.">
          <Touch onPress={() => setSheet("freeze")} scaleOnPress={false}>
            <View style={styles.linkRow}>
              <Snowflake size={16} color={palette.mutedForeground} />
              <View style={{ flex: 1 }}>
                <Txt size={13.5} weight="medium">
                  {settings.user.frozen ? "Hesabı geri aç" : "Hesabı dondur"}
                </Txt>
                <Txt size={11.5} tone="muted">
                  Profilin ve listelerin gizlenir; verilerin silinmez.
                </Txt>
              </View>
            </View>
          </Touch>
          <Divider />
          <Touch onPress={() => setSheet("delete")} scaleOnPress={false}>
            <View style={styles.linkRow}>
              <Trash2 size={16} color={palette.destructive} />
              <View style={{ flex: 1 }}>
                <Txt size={13.5} weight="medium" style={{ color: palette.destructive }}>
                  Hesabı sil
                </Txt>
                <Txt size={11.5} tone="muted">
                  Geri alınamaz: gönderiler, mesajlar ve kayıtlar silinir.
                </Txt>
              </View>
            </View>
          </Touch>
          <Divider />
          <Button label="Çıkış yap" variant="danger" onPress={() => void signOut()} full />
        </Section>
      ) : null}

      {/* ---------------------------------------------------------------- sunucu */}
      <Section icon={Server} title="Sunucu" description="Adres sabittir; uygulama bu sunucuya bağlanır.">
        <View style={[styles.serverChip, { borderColor: palette.border, backgroundColor: palette.muted }]}>
          <Server size={14} color={palette.mutedForeground} />
          <Txt size={12.5} weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
            {SERVER_URL.replace(/^https?:\/\//, "")}
          </Txt>
          <Check size={14} color={palette.success} />
        </View>
        <Txt size={11.5} tone="muted" style={{ lineHeight: 18 }}>
          Sunucu adresi değiştirilemez: oturum, listeler ve topluluk her cihazda aynı sunucuda kalır.
          Uygulama {Application.nativeApplicationVersion ?? "—"} ({Application.nativeBuildVersion ?? "—"}) ·{" "}
          {Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : Platform.OS}
        </Txt>
        {loading ? (
          <Txt size={11} tone="muted">
            Ayarlar yenileniyor…
          </Txt>
        ) : null}
      </Section>

      {/* ---------------------------------------------------------------- alt sayfalar */}
      <AppSheet visible={sheet === "avatar"} onClose={() => setSheet("none")} title="Profil fotoğrafı">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Txt size={12.5} tone="muted">
            Hazır avatarlardan birini seç ya da fotoğrafını kaldır.
          </Txt>
          <View style={styles.avatarGrid}>
            {(settings?.avatars ?? []).map((option) => (
              <Touch
                key={option.key}
                onPress={() => {
                  void patch("/api/profile/avatar", { key: option.key }, "Profil fotoğrafı güncellendi");
                  setSheet("none");
                }}
                accessibilityLabel={option.name}
              >
                <Image
                  source={{ uri: mediaUrl(option.src) ?? option.src }}
                  style={{ width: 54, height: 54, borderRadius: 27 }}
                  contentFit="cover"
                  transition={120}
                />
              </Touch>
            ))}
          </View>
          <Button
            label="Fotoğrafı kaldır"
            variant="outline"
            onPress={() => {
              void patch("/api/profile/avatar", { key: "reset" }, "Profil fotoğrafı kaldırıldı");
              setSheet("none");
            }}
          />
        </View>
      </AppSheet>

      <AppSheet
        visible={sheet === "freeze"}
        onClose={() => setSheet("none")}
        title={settings?.user.frozen ? "Hesabı geri aç" : "Hesabı dondur"}
      >
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            {settings?.user.frozen
              ? "Hesabın yeniden açılacak; listelerin ve geçmişin olduğu gibi kalır."
              : "Dondurulmuş hesapta profil ve listeler gizlenir. İstediğin an tek dokunuşla geri açabilirsin."}
          </Txt>
          <Button
            label={settings?.user.frozen ? "Geri aç" : "Dondur"}
            onPress={() => {
              void patch("/api/account/freeze", { frozen: !settings?.user.frozen });
              setSheet("none");
            }}
            loading={busy}
            full
          />
        </View>
      </AppSheet>

      <AppSheet visible={sheet === "delete"} onClose={() => setSheet("none")} title="Hesabı sil">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            Bu işlem geri alınamaz. Onaylamak için aşağıya{" "}
            <Txt weight="bold" size={13}>
              HESABIMI SIL
            </Txt>{" "}
            yaz.
          </Txt>
          <Field label="Onay" value={confirm} onChangeText={setConfirm} placeholder="HESABIMI SIL" />
          <Button
            label="Hesabımı kalıcı olarak sil"
            variant="danger"
            onPress={deleteAccount}
            loading={busy}
            disabled={confirm.trim() !== "HESABIMI SIL"}
            full
          />
        </View>
      </AppSheet>
    </Page>
  );
}

/* ------------------------------------------------------------------ yardımcılar */

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const palette = usePalette();
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 9,
            backgroundColor: palette.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={16} color={palette.accentForeground} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={15} weight="semibold">
            {title}
          </Txt>
          {description ? (
            <Txt size={11.5} tone="muted">
              {description}
            </Txt>
          ) : null}
        </View>
      </View>
      <Card style={{ gap: space.md }}>{children}</Card>
    </View>
  );
}

function ToggleRow({
  title,
  description,
  value,
  onValueChange,
}: {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <View style={{ flex: 1 }}>
        <Txt size={13.5} weight="medium">
          {title}
        </Txt>
        {description ? (
          <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
            {description}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: palette.primary, false: palette.surface3 }}
        thumbColor={palette.card}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 46,
  },
  avatarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.md,
  },
  serverChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.field,
    paddingHorizontal: space.md,
    height: 42,
  },
});
