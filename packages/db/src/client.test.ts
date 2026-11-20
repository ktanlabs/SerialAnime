import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { DATABASE_NOT_CONFIGURED_MESSAGE, db } from "./client";

/**
 * Yapılandırma yokken veri katmanı asılı kalmamalı: sayfalar hata/boş durumuna dönebilsin.
 * (Gerçek bağlantı yok; zaman aşımı davranışının kendisi ölçülür.)
 */
describe("veritabanı istemcisi", () => {
  it.skipIf(Boolean(process.env.DATABASE_URL))(
    "DATABASE_URL yokken sorguyu beklemeden reddeder",
    async () => {
      const startedAt = Date.now();
      const error = await db.execute(sql`select 1`).catch((cause: unknown) => cause);

      expect(error).toBeInstanceOf(Error);
      const message = [
        (error as Error).message,
        ((error as Error).cause as Error | undefined)?.message,
      ]
        .filter(Boolean)
        .join(" | ");
      expect(message).toContain(DATABASE_NOT_CONFIGURED_MESSAGE);
      expect(Date.now() - startedAt).toBeLessThan(1_000);
    },
  );
});
