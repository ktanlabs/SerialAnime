import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

/**
 * Neon (WebSocket havuzu): işlem (transaction) destekler.
 * Bağlantı ilk sorguda kurulur; `DATABASE_URL` yoksa import sırasında hata vermez
 * (build sırasında modülün yüklenebilmesi için).
 */
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export const db = drizzle(pool, { schema });
export { schema };
