import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Bug,
  CalendarDays,
  ChevronRight,
  Compass,
  FileText,
  Gift,
  Info,
  Library,
  ListVideo,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Newspaper,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Store,
  Trophy,
  Tv,
  User,
  X,
} from "lucide-react-native";
import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette, useCanModerate, useSession } from "./state";
import { font, radius, space } from "./theme";
import { Avatar, Divider, Txt, Touch } from "./ui";

/**
 * Üst çubuk — sitenin `TopNav`'ının native karşılığı.
 *
 * Ana ekranlarda marka, arama, bildirim ve menü; alt sayfalarda geri oku ve başlık.
 * Arama kutusu gerçek bir alandır (dokununca `/arama` açılır), sitenin arama katmanıyla aynı işi yapar.
 */
export function AppHeader({
  title,
  subtitle,
  back,
  showBrand = false,
  right,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  showBrand?: boolean;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { user, unread, status } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <View style={[styles.header, { borderBottomColor: palette.border }]}>
      <View style={styles.row}>
        {back ? (
          <Touch onPress={() => router.back()} accessibilityLabel="Geri" hitSlop={8}>
            <View style={styles.iconButton}>
              <ArrowLeft size={19} color={palette.foreground} />
            </View>
          </Touch>
        ) : null}

        {showBrand || (!title && !back) ? (
          <Touch
            onPress={() => router.navigate("/")}
            scaleOnPress={false}
            accessibilityLabel="SerialAnime ana sayfa"
          >
            <View style={styles.brand}>
              <Image
                source={require("../assets/logo.png")}
                style={styles.logo}
                contentFit="contain"
              />
              <Txt weight="bold" size={16.5} style={{ letterSpacing: -0.4 }}>
                SerialAnime
              </Txt>
            </View>
          </Touch>
        ) : null}

        {title ? (
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt weight="bold" size={17} numberOfLines={1} style={{ letterSpacing: -0.3 }}>
              {title}
            </Txt>
            {subtitle ? (
              <Txt size={11.5} tone="muted" numberOfLines={1}>
                {subtitle}
              </Txt>
            ) : null}
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        {right}

        {title || back ? null : (
          <>
            <Touch onPress={() => router.push("/arama")} accessibilityLabel="Ara" hitSlop={6}>
              <View style={styles.iconButton}>
                <Search size={19} color={palette.foreground} strokeWidth={1.9} />
              </View>
            </Touch>
            <Touch
              onPress={() => router.push("/bildirimler")}
              accessibilityLabel="Bildirimler"
              hitSlop={6}
            >
              <View style={styles.iconButton}>
                <Bell size={19} color={palette.foreground} strokeWidth={1.9} />
                {unread > 0 ? (
                  <View style={[styles.badge, { backgroundColor: palette.sakura }]}>
                    <Txt size={9} weight="bold" style={{ color: "#ffffff" }}>
                      {unread > 99 ? "99+" : unread}
                    </Txt>
                  </View>
                ) : null}
              </View>
            </Touch>
            <Touch onPress={() => setMenuOpen(true)} accessibilityLabel="Menü" hitSlop={6}>
              <View style={styles.iconButton}>
                <Menu size={20} color={palette.foreground} strokeWidth={1.9} />
              </View>
            </Touch>
            {status === "auth" ? null : (
              <Touch onPress={() => router.push("/giris")} accessibilityLabel="Giriş yap">
                <View style={[styles.signIn, { borderColor: palette.border }]}>
                  <Txt size={12} weight="semibold">
                    Giriş
                  </Txt>
                </View>
              </Touch>
            )}
          </>
        )}
      </View>

      {/* Mobil arama alanı: sitenin üst çubuğundaki arama düğmesinin geniş hâli. */}
      {!title && !back ? (
        <Touch
          onPress={() => router.push("/arama")}
          accessibilityLabel="Anime, kullanıcı veya gönderi ara"
        >
          <View
            style={[styles.search, { borderColor: palette.border, backgroundColor: palette.card }]}
          >
            <Search size={15} color={palette.mutedForeground} />
            <Txt size={13} tone="muted" style={{ flex: 1 }}>
              Anime, kullanıcı veya gönderi ara
            </Txt>
          </View>
        </Touch>
      ) : null}

      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} />

      {user ? null : null}
    </View>
  );
}

const MENU: {
  group: string;
  items: { label: string; hint: string; href: string; icon: typeof Compass }[];
}[] = [
  {
    group: "Keşfet",
    items: [
      { label: "Keşfet", hint: "Tür, sezon, puan", href: "/kesfet", icon: Compass },
      { label: "Kitaplık", hint: "İzlediklerin ve puanların", href: "/kitaplik", icon: Library },
      { label: "Arama", hint: "Anime, kullanıcı, gönderi", href: "/arama", icon: Search },
      { label: "Listelerim", hint: "Kendi seçkilerin", href: "/listelerim", icon: ListVideo },
      { label: "Yayın takvimi", hint: "Bu hafta ne çıkıyor", href: "/takvim", icon: CalendarDays },
      { label: "Wrapped", hint: "Aylık izleme özetin", href: "/wrapped", icon: Sparkles },
      { label: "Blog", hint: "Duyurular ve yazılar", href: "/blog", icon: Newspaper },
      { label: "TV uygulaması", hint: "Büyük ekran, QR eşleştirme", href: "/tv", icon: Tv },
      { label: "Görevler", hint: "Günlük ve haftalık hedefler", href: "/gorevler", icon: Trophy },
      { label: "Market", hint: "Sakura ile kozmetikler", href: "/market", icon: Store },
      { label: "Davet et", hint: "Arkadaşını getir", href: "/davet", icon: Gift },
    ],
  },
  {
    group: "Topluluk",
    items: [
      { label: "Akış", hint: "Gönderiler ve yorumlar", href: "/topluluk", icon: MessageSquare },
      { label: "Mesajlar", hint: "Özel sohbetler", href: "/mesajlar", icon: MessageSquare },
      { label: "Bildirimler", hint: "Beğeni, yanıt, takip", href: "/bildirimler", icon: Bell },
    ],
  },
  {
    group: "Hesap",
    items: [
      { label: "Profilim", hint: "Kitaplığın ve rozetlerin", href: "/profil", icon: User },
      { label: "Ayarlar", hint: "Tema, gizlilik, bildirim", href: "/ayarlar", icon: Settings },
    ],
  },
  {
    group: "Yasal",
    items: [
      { label: "Kullanım Şartları", hint: "", href: "/hukuk/sartlar", icon: ScrollText },
      { label: "Gizlilik Politikası", hint: "", href: "/hukuk/gizlilik", icon: Shield },
      { label: "Topluluk Kuralları", hint: "", href: "/hukuk/topluluk-kurallari", icon: FileText },
      { label: "Çerezler", hint: "", href: "/hukuk/cerezler", icon: Bookmark },
      { label: "Sürüm notları", hint: "Neler değişti", href: "/surum-notlari", icon: Info },
      { label: "Uygulama hakkında", hint: "Sürüm ve sunucu", href: "/hukuk/hakkinda", icon: Info },
      { label: "Hata bildir", hint: "Sorunu ekibe ilet", href: "/hata-bildir", icon: Bug },
    ],
  },
];

function MenuSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { user, status, signOut } = useSession();
  const canModerate = useCanModerate();

  const go = (href: string) => {
    onClose();
    router.push(href as never);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[
          styles.menu,
          {
            backgroundColor: palette.card,
            borderColor: palette.border,
            paddingBottom: insets.bottom + space.lg,
          },
        ]}
      >
        <View style={styles.menuHead}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flex: 1 }}>
            {user ? (
              <Avatar uri={user.image} name={user.name} size={38} />
            ) : (
              <View
                style={[
                  styles.menuAvatarFallback,
                  { backgroundColor: palette.accent, borderColor: palette.border },
                ]}
              >
                <User size={18} color={palette.accentForeground} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt weight="semibold" size={14.5} numberOfLines={1}>
                {user ? user.name : "SerialAnime"}
              </Txt>
              <Txt size={11.5} tone="muted" numberOfLines={1}>
                {user ? `@${user.username ?? "kullanici"}` : "Giriş yap ya da ücretsiz hesap aç"}
              </Txt>
            </View>
          </View>
          <Touch onPress={onClose} accessibilityLabel="Kapat" hitSlop={8}>
            <X size={19} color={palette.mutedForeground} />
          </Touch>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
          {MENU.map((section) => (
            <View key={section.group} style={{ gap: 2, paddingTop: space.sm }}>
              <Txt size={10.5} weight="semibold" tone="muted" style={{ letterSpacing: 0.6 }}>
                {section.group.toLocaleUpperCase("tr")}
              </Txt>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Touch key={item.href} onPress={() => go(item.href)} scaleOnPress={false}>
                    <View style={styles.menuRow}>
                      <Icon size={17} color={palette.mutedForeground} strokeWidth={1.9} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Txt size={13.5} weight="medium">
                          {item.label}
                        </Txt>
                        {item.hint ? (
                          <Txt size={11} tone="muted">
                            {item.hint}
                          </Txt>
                        ) : null}
                      </View>
                      <ChevronRight size={15} color={palette.mutedForeground} />
                    </View>
                  </Touch>
                );
              })}
              <Divider style={{ marginTop: space.sm }} />
            </View>
          ))}

          {canModerate ? (
            <View style={{ gap: 2, paddingTop: space.sm }}>
              <Txt size={10.5} weight="semibold" tone="muted" style={{ letterSpacing: 0.6 }}>
                YÖNETİM
              </Txt>
              <Touch onPress={() => go("/moderasyon")} scaleOnPress={false}>
                <View style={styles.menuRow}>
                  <ShieldCheck size={17} color={palette.primary} strokeWidth={1.9} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt size={13.5} weight="medium">
                      Moderasyon paneli
                    </Txt>
                    <Txt size={11} tone="muted">
                      Raporlar, kullanıcılar, katalog
                    </Txt>
                  </View>
                  <ChevronRight size={15} color={palette.mutedForeground} />
                </View>
              </Touch>
              <Divider style={{ marginTop: space.sm }} />
            </View>
          ) : null}

          {status === "auth" ? (
            <Touch
              onPress={() => {
                onClose();
                void signOut();
                router.replace("/");
              }}
              scaleOnPress={false}
            >
              <View style={styles.menuRow}>
                <LogOut size={17} color={palette.destructive} strokeWidth={1.9} />
                <Txt size={13.5} weight="medium" style={{ color: palette.destructive }}>
                  Çıkış yap
                </Txt>
              </View>
            </Touch>
          ) : (
            <View style={{ flexDirection: "row", gap: space.sm, paddingTop: space.md }}>
              <Touch onPress={() => go("/giris")} style={{ flex: 1 }}>
                <View style={[styles.menuCta, { borderColor: palette.border }]}>
                  <LogIn size={16} color={palette.foreground} />
                  <Txt size={13} weight="semibold">
                    Giriş yap
                  </Txt>
                </View>
              </Touch>
              <Touch onPress={() => go("/kayit")} style={{ flex: 1 }}>
                <View
                  style={[
                    styles.menuCta,
                    { borderColor: palette.primary, backgroundColor: palette.accent },
                  ]}
                >
                  <Txt size={13} weight="semibold" style={{ color: palette.accentForeground }}>
                    Hesap aç
                  </Txt>
                </View>
              </Touch>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    gap: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 44 },
  brand: { flexDirection: "row", alignItems: "center", gap: space.sm },
  logo: { width: 26, height: 26, borderRadius: 7 },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.field,
  },
  badge: {
    position: "absolute",
    top: 3,
    right: 2,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  signIn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  search: {
    height: 38,
    borderRadius: radius.field,
    borderWidth: 1,
    paddingHorizontal: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  menu: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space.xs,
  },
  menuHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  menuAvatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 46,
    paddingVertical: space.xs,
  },
  menuCta: {
    height: 44,
    borderRadius: radius.field,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
});
