import type { E2eeAdapter } from "@/lib/community/e2ee/types";

/**
 * Faz 5'in kalanında bağlanacak. Şimdilik `null`: DM arayüzü şifreleme olmadan hiçbir zaman
 * açılmaz (bkz. lib/e2ee/types.ts başlığı).
 */
export const activeE2eeAdapter: E2eeAdapter | null = null;
