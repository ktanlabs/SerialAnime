import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import type { NeonDatabase } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

/**
 * Veritabanı istemcisi.
 *
 * Üretim: Neon (WebSocket havuzu), işlem (transaction) destekler. Bağlantı ilk sorguda kurulur;
 * `DATABASE_URL` yoksa import sırasında hata vermez (build sırasında modülün yüklenebilmesi için).
 *
 * `DATABASE_URL` tanımlı değilken gerçek bir havuz kurmak yanıltıcıydı: sürücü anlamsız bir
 * adrese bağlanmayı deniyor ve istek dakikalarca asılı kalıyordu (ölçüldü: tek bir uç nokta
 * 4,9 dk). Bu durumda sayfa ne veri ne hata durumuna geçebiliyor, kullanıcı sonsuz iskelette
 * kalıyordu. Artık yapılandırma yoksa her sorgu ANINDA ve açık mesajla reddedilir; çağıran
 * taraflar `.catch()` ile tasarlanmış boş/hata durumunu gösterir.
 *
 * Yerel geliştirme: adres localhost ise standart `pg` sürücüsü kullanılır. Böylece yerel bir
 * Postgres (ya da `scripts/dev-db-server.mjs` ile açılan PGlite sunucusu) Neon hesabı
 * gerektirmeden aynı şemayla çalışır.
 */
const connectionString = process.env.DATABASE_URL?.trim();
export const isDatabaseConfigured = Boolean(connectionString);

/** Yapılandırma yokken sorguların fırlattığı hata: günlükte tek bakışta anlaşılır. */
export const DATABASE_NOT_CONFIGURED_MESSAGE =
  "DATABASE_URL tanımlı değil: veritabanı okuması yapılamıyor.";

function isLocalHost(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}

/**
 * Yapılandırılmamış istemci: bağlantı kurmayı denemez, sorguyu hemen reddeder.
 *
 * Drizzle, `instanceof Pool` olmayan istemcilerde doğrudan `client.query(...)` çağırır
 * (bkz. drizzle-orm/neon-serverless/session.js), bu yüzden `query` yeterli.
 */
function createUnconfiguredClient() {
  const fail = () => Promise.reject(new Error(DATABASE_NOT_CONFIGURED_MESSAGE));
  return {
    query: fail,
    connect: fail,
    end: () => Promise.resolve(),
    on: () => undefined,
    once: () => undefined,
    removeListener: () => undefined,
  } as unknown as NeonPool;
}

/**
 * Gerçek havuz: bağlantı kurulumu üst sınırlı. Veritabanı ağı yavaşladığında istek
 * dakikalarca beklemesin; 4 sn sonra sorgu hata verir ve sayfa hata durumunu gösterir.
 */
const neonPool: NeonPool = isDatabaseConfigured
  ? new NeonPool({ connectionString, connectionTimeoutMillis: 4_000, max: 10 })
  : createUnconfiguredClient();

function createDatabase(): NeonDatabase<typeof schema> {
  if (connectionString && isLocalHost(connectionString)) {
    const localPool = new PgPool({ connectionString, connectionTimeoutMillis: 4_000, max: 10 });
    return drizzlePg(localPool, { schema }) as unknown as NeonDatabase<typeof schema>;
  }
  return drizzleNeon(neonPool, { schema });
}

export const db = createDatabase();
export { schema };
