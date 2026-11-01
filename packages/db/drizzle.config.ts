import { defineConfig } from "drizzle-kit";

/**
 * Yalnızca `db:generate` (migration DOSYASI üretimi) ve `db:studio` için. Migration'lar artık
 * `scripts/migrate.mjs` ile Vercel dağıtımında uygulanır. `generate` veritabanına bağlanmaz,
 * bu yüzden DATABASE_URL olmadan da çalışır; `studio` için gerçek adres gerekir.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "postgres://yok:yok@localhost:5432/yok" },
});
