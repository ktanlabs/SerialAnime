import "server-only";

import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, lt, schema, db } from "@serialanime/db";

/**
 * TV ↔ telefon oturum eşleştirmesi.
 *
 * Oturum çerezi Better Auth'un kendi çerezidir: onaylayan telefondan alınır, TV'ye aktarılır.
 * Böylece TV gerçek bir oturuma sahip olur (ilerleme, liste, mesajlar çalışır) ve çıkış yaptığında
 * oturum normal şekilde sonlanır. Arada kalan eşleştirme kaydı tek kullanımlık ve kısa ömürlüdür.
 */

/** Eşleştirme anahtarının ömrü: QR'ı okutup onaylamak için fazlasıyla yeterli. */
const PAIRING_TTL_MS = 10 * 60_000;

/** Aynı ömrün dakika karşılığı: arayüzde "10 dakika" metni sabit yazılmaz, buradan okunur. */
export const PAIRING_TTL_MINUTES = Math.round(PAIRING_TTL_MS / 60_000);

/**
 * Onaydan sonra çerezin yeniden verilebildiği süre.
 * TV çerezi alamadan sayfayı yenilerse ya da istek düşerse kullanıcı yeniden kod üretmek
 * zorunda kalmasın; kayıt bu pencereden sonra silinir.
 */
const PAIRING_DELIVERY_WINDOW_MS = 3 * 60_000;

export interface StartedPairing {
  id: string;
  secret: string;
  userCode: string;
  expiresAt: Date;
}

export interface PairingCookie {
  name: string;
  value: string;
}

function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

/** Süresi dolmuş eşleştirmeleri temizler (her yeni istekte fırsatçı temizlik). */
export async function purgeExpiredPairings(): Promise<void> {
  await db
    .delete(schema.devicePairing)
    .where(lt(schema.devicePairing.expiresAt, new Date()))
    .catch(() => undefined);
}

export async function startPairing(deviceLabel: string | null): Promise<StartedPairing> {
  await purgeExpiredPairings();

  const secret = randomBytes(24).toString("base64url");
  const userCode = String(randomInt(100_000, 1_000_000));
  const expiresAt = new Date(Date.now() + PAIRING_TTL_MS);
  const [row] = await db
    .insert(schema.devicePairing)
    .values({
      id: crypto.randomUUID(),
      secretHash: hashSecret(secret),
      userCode,
      deviceLabel: deviceLabel?.slice(0, 80) ?? null,
      expiresAt,
    })
    .returning({ id: schema.devicePairing.id });

  return { id: row?.id ?? "", secret, userCode, expiresAt };
}

/**
 * Onaylayan telefondan Better Auth oturum çerezini okur.
 * Better Auth production'da `__Secure-` önekli, geliştirmede öneksiz adı kullanır.
 */
export function readAuthSessionCookie(cookieHeader: string | null): PairingCookie | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const index = trimmed.indexOf("=");
    if (index <= 0) continue;
    const name = trimmed.slice(0, index);
    if (name === "better-auth.session_token" || name === "__Secure-better-auth.session_token") {
      const value = trimmed.slice(index + 1);
      if (value) return { name, value };
    }
  }
  return null;
}

export interface PairingRecord {
  id: string;
  status: string;
  expiresAt: Date;
  /** TV'nin kendini tanıttığı etiket ("Chrome · Android TV" gibi); yoksa null. */
  deviceLabel: string | null;
  userId: string | null;
  sessionCookieName: string | null;
  sessionCookieValue: string | null;
  approvedAt: Date | null;
  userCode: string;
}

export async function getPairing(secret: string): Promise<PairingRecord | null> {
  if (!secret || secret.length > 200) return null;
  const [row] = await db
    .select({
      id: schema.devicePairing.id,
      status: schema.devicePairing.status,
      expiresAt: schema.devicePairing.expiresAt,
      deviceLabel: schema.devicePairing.deviceLabel,
      userId: schema.devicePairing.userId,
      sessionCookieName: schema.devicePairing.sessionCookieName,
      sessionCookieValue: schema.devicePairing.sessionCookieValue,
      approvedAt: schema.devicePairing.approvedAt,
      userCode: schema.devicePairing.userCode,
    })
    .from(schema.devicePairing)
    .where(eq(schema.devicePairing.secretHash, hashSecret(secret)))
    .limit(1);
  return row ?? null;
}

/**
 * Telefonun onayı: oturum çerezini eşleştirme kaydına yazar.
 * Yalnızca girişli kullanıcı çağırabilir; süresi dolmuş ya da tüketilmiş kayıt kabul edilmez.
 */
export async function approvePairing(input: {
  secret: string;
  userId: string;
  cookie: PairingCookie;
}): Promise<"ok" | "not_found" | "expired" | "already"> {
  const pairing = await getPairing(input.secret);
  if (!pairing) return "not_found";
  if (pairing.expiresAt.getTime() <= Date.now()) return "expired";
  if (pairing.status === "approved") return "already";

  const rows = await db
    .update(schema.devicePairing)
    .set({
      status: "approved",
      userId: input.userId,
      sessionCookieName: input.cookie.name,
      sessionCookieValue: input.cookie.value,
      approvedAt: new Date(),
    })
    .where(and(eq(schema.devicePairing.id, pairing.id), eq(schema.devicePairing.status, "pending")))
    .returning({ id: schema.devicePairing.id });
  return rows.length > 0 ? "ok" : "already";
}

/**
 * TV'nin yoklaması: onaylanmışsa çerezi döndürür.
 *
 * Çerez onaydan sonra kısa bir süre yeniden verilir: TV sayfayı yenilerken istek düşerse
 * kullanıcı yeniden kod üretmez. Pencere kapanınca kayıt silinir.
 */
export async function takeApprovedPairing(secret: string): Promise<PairingCookie | null> {
  const pairing = await getPairing(secret);
  if (!pairing || pairing.status !== "approved") return null;
  if (!pairing.sessionCookieName || !pairing.sessionCookieValue) return null;

  const approvedAt = pairing.approvedAt?.getTime() ?? 0;
  if (!approvedAt || Date.now() - approvedAt > PAIRING_DELIVERY_WINDOW_MS) {
    await db
      .delete(schema.devicePairing)
      .where(eq(schema.devicePairing.id, pairing.id))
      .catch(() => undefined);
    return null;
  }

  return { name: pairing.sessionCookieName, value: pairing.sessionCookieValue };
}

/**
 * Kodla onay: QR okutamayan kullanıcı, TV'de gördüğü 6 haneli kodu sitede yazar.
 * Kod tek başına yetmez — çağıran kullanıcı oturum sahibi olmalıdır (uç nokta kontrol eder).
 */
export async function approvePairingByCode(input: {
  code: string;
  userId: string;
  cookie: PairingCookie;
}): Promise<"ok" | "not_found" | "expired" | "already"> {
  const code = input.code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return "not_found";

  const [pairing] = await db
    .select({
      id: schema.devicePairing.id,
      status: schema.devicePairing.status,
      expiresAt: schema.devicePairing.expiresAt,
    })
    .from(schema.devicePairing)
    .where(and(eq(schema.devicePairing.userCode, code), eq(schema.devicePairing.status, "pending")))
    .orderBy(desc(schema.devicePairing.createdAt))
    .limit(1)
    .catch(() => []);

  if (!pairing) return "not_found";
  if (pairing.expiresAt.getTime() <= Date.now()) return "expired";

  const rows = await db
    .update(schema.devicePairing)
    .set({
      status: "approved",
      userId: input.userId,
      sessionCookieName: input.cookie.name,
      sessionCookieValue: input.cookie.value,
      approvedAt: new Date(),
    })
    .where(and(eq(schema.devicePairing.id, pairing.id), eq(schema.devicePairing.status, "pending")))
    .returning({ id: schema.devicePairing.id });

  return rows.length > 0 ? "ok" : "already";
}

/** Sabit süreli karşılaştırma: kod denemelerinde zamanlama sızıntısı olmasın. */
export function sameCode(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
