import "server-only";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { ageBracketFromBirthDate, type ContentViewer } from "@serialanime/shared";
import { auth } from "@/lib/auth/auth";
import { withTimeout } from "@/lib/core/with-timeout";
import { getEnforcementState } from "@/lib/moderation/sanctions";

/**
 * Kimlik okuması için üst sınır. Oturum sorgusu askıda kalırsa sayfa onlarca saniye
 * açılmıyordu; süre aşımında ziyaretçi anonim sayılır (kapalı-varsayılan: 18+ içerik
 * gösterilmez, kimlikli işlem yapılmaz).
 */
const SESSION_TIMEOUT_MS = 3_000;
const ENFORCEMENT_TIMEOUT_MS = 2_000;

export interface SessionUser {
  id: string;
  username: string | null;
  /** Görünen ad (topluluk gönderilerinde avatarla birlikte gösterilir). */
  name: string;
  /** Profil görseli (yoksa baş harf gösterilir). */
  image: string | null;
  /** Yalnızca izleyicinin KENDİ tercihini göstermek içindir (ör. Ayarlar). Oturum çerezi kısa süre
   *  önbelleklenebileceğinden, BAŞKA bir kullanıcının gizlilik durumuna karar vermek için kullanılmaz —
   *  o karar her zaman `lib/community/social.ts` üzerinden veritabanından taze okunur. */
  isPrivate: boolean;
  viewer: ContentViewer;
  /** Aktif sohbet kısıtı (susturma/sohbet banı). Mesaj, yorum ve topluluk paylaşımı uç noktaları bunu kontrol eder. */
  muted: boolean;
  /** Sohbet banı ayrı bayrak: susturma ile aynı sosyal kısıtı uygular. */
  chatBanned: boolean;
  /** Genel ban: siteyi gezebilir, etkileşim yapamaz. */
  banned: boolean;
  /** Hesabını dondurmuş mu? Oturum geçerlidir; yalnızca içerik yerine "donduruldu" ekranı gösterilir. */
  frozen: boolean;
  /** Silme talebi oluşturulmuş mu? Özel durum ekranı gösterilir, etkileşim kapalıdır. */
  deletionRequested: boolean;
}

/**
 * Oturumu (varsa) doğrulanmış kullanıcıya çevirir. İstemcinin söylediği hiçbir şeye güvenilmez:
 * yaş aralığı, doğum tarihinden HER SEFERİNDE yeniden hesaplanır.
 *
 * Kapalı-varsayılan (fail-closed): oturum doğrulanamazsa `null` döner → izleyici anonim sayılır
 * ve 18+ içerik gösterilmez. AKTİF BİR YASAKLAMASI (geçici/kalıcı ban) olan kullanıcı da aynı
 * şekilde `null` döner — çerezleri geçerli kalsa bile platformda hiçbir kimlikli işlem yapamaz.
 * Susturma (mute) bunun dışındadır: oturum normal döner, yalnızca `muted` alanı işaretlenir —
 * kullanıcı hâlâ göz atabilir, ayarlarını değiştirebilir, yalnızca yeni içerik paylaşamaz.
 */
export async function sessionUserFromHeaders(requestHeaders: Headers): Promise<SessionUser | null> {
  // Hata da süre aşımı da aynı sonuca çıkar: oturum doğrulanamadı → anonim.
  const session = await withTimeout(auth.api.getSession({ headers: requestHeaders }), SESSION_TIMEOUT_MS);
  if (!session) return null;

  const user = session.user as typeof session.user & {
    username?: string | null;
    birthDate?: string;
    adultContentEnabled?: boolean;
    isPrivate?: boolean;
    onboardingCompleted?: boolean;
    frozenAt?: Date | string | null;
    deletionRequestedAt?: Date | string | null;
    deletedAt?: Date | string | null;
  };

  // Google ile gelip doğum tarihi/kullanıcı adını henüz vermemiş hesap: platformda kimliksiz sayılır (yaş kapısı).
  if (user.onboardingCompleted === false) return null;
  // Silinmiş hesap hiçbir işlem yapamaz.
  if (user.deletedAt) return null;

  const enforcement = (await withTimeout(getEnforcementState(user.id), ENFORCEMENT_TIMEOUT_MS)) ?? {
    muted: false,
    chatBanned: false,
    banned: false,
  };

  // Aktif genel ban: site içeriğine ve kimlikli tüm uç noktalara erişim kapalıdır. Kullanıcı
  // yalnızca /api/account/status üzerinden ban ekranını (gerekçe, süre, itiraz) görebilir.
  // Böylece kısıt yalnızca arayüzde değil, doğrudan API çağrılarında da geçerlidir.
  if (enforcement.banned) return null;

  return {
    id: user.id,
    username: user.username ?? null,
    name: user.name,
    image: user.image ?? null,
    isPrivate: Boolean(user.isPrivate),
    viewer: {
      ageBracket: user.birthDate ? ageBracketFromBirthDate(user.birthDate) : "unknown",
      adultContentEnabled: Boolean(user.adultContentEnabled),
    },
    muted: enforcement.chatBanned,
    chatBanned: enforcement.chatBanned,
    banned: enforcement.banned,
    frozen: Boolean(user.frozenAt),
    deletionRequested: Boolean(user.deletionRequestedAt),
  };
}

/**
 * Sunucu bileşenleri için (istek başlıklarını Next'ten alır).
 *
 * İstek başına tekilleştirilir: sayfa hem kendi hem `getViewer` üzerinden oturumu sorar;
 * önbellek olmadan aynı oturum ve yaptırım sorgusu iki kez çalışıyordu.
 */
const cachedSessionUser = cache(async (): Promise<SessionUser | null> => sessionUserFromHeaders(await headers()));

export async function getSessionUser(): Promise<SessionUser | null> {
  return cachedSessionUser();
}

/**
 * İçerik politikasının anladığı izleyici. Safe Mode cihaz bazlı bir tercihtir (çerez), bu yüzden
 * anonim ziyaretçide de uygulanır; oturum yoksa yalnızca bu bayrak taşınır.
 */
export async function getViewer(): Promise<ContentViewer> {
  const [user, cookieStore] = await Promise.all([getSessionUser(), cookies()]);
  const safeMode = cookieStore.get("sa_safe_mode")?.value === "1";
  if (!user) return { ageBracket: "unknown", adultContentEnabled: false, safeMode };
  return { ...user.viewer, safeMode };
}
