import "server-only";

import { db, eq, schema } from "@serialanime/db";

export interface AccountSettings {
  autoSkipIntro: boolean;
  autoplayNextEpisode: boolean;
  wrappedPublic: boolean;
}

/** Ayarlar sayfasının ihtiyaç duyduğu, oturumun kendisinde taşınmayan alanlar. */
export async function getAccountSettings(userId: string): Promise<AccountSettings> {
  const [row] = await db
    .select({
      autoSkipIntro: schema.user.autoSkipIntro,
      autoplayNextEpisode: schema.user.autoplayNextEpisode,
      wrappedPublic: schema.user.wrappedPublic,
    })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  return row ?? { autoSkipIntro: false, autoplayNextEpisode: true, wrappedPublic: false };
}
