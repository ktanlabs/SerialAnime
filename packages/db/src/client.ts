import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

/**
 * Neon (WebSocket havuzu): işlem (transaction) destekler.
 * Bağlantı ilk sorguda kurulur; `DATABASE_URL` yoksa import sırasında hata vermez
 * (build sırasında modülün yüklenebilmesi için).
 *
 * `DATABASE_URL` tanımlı değilken gerçek bir havuz kurmak yanıltıcıydı: sürücü anlamsız bir
 * adrese bağlanmayı deniyor ve istek dakikalarca asılı kalıyordu (ölçüldü: tek bir uç nokta
 * 4,9 dk). Bu durumda sayfa ne veri ne hata durumuna geçebiliyor, kullanıcı sonsuz iskelette
 * kalıyordu. Artık yapılandırma yoksa her sorgu ANINDA ve açık mesajla reddedilir; çağıran
 * taraflar `.catch()` ile tasarlanmış boş/hata durumunu gösterir.
 */
const connectionString = process.env.DATABASE_URL?.trim();
export const isDatabaseConfigured = Boolean(connectionString);

/** Yapılandırma yokken sorguların fırlattığı hata: günlükte tek bakışta anlaşılır. */
export const DATABASE_NOT_CONFIGURED_MESSAGE =
  "DATABASE_URL tanımlı değil: veritabanı okuması yapılamıyor.";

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
  } as unknown as Pool;
}

/**
 * Gerçek havuz: bağlantı kurulumu üst sınırlı. Veritabanı ağı yavaşladığında istek
 * dakikalarca beklemesin; 4 sn sonra sorgu hata verir ve sayfa hata durumunu gösterir.
 */
const pool: Pool = isDatabaseConfigured
  ? new Pool({ connectionString, connectionTimeoutMillis: 4_000, max: 10 })
  : createUnconfiguredClient();

export const db = drizzle(pool, { schema });
export { schema };
