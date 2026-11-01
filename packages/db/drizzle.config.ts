import { defineConfig } from "drizzle-kit";
import ws from "ws";

// Vercel build (Node.js) ortamında Neon'un WebSocket üzerinden çalışabilmesi için 
// ws kütüphanesini global nesneye enjekte ediyoruz.
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = ws as any;
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { 
    url: "postgresql://neondb_owner:npg_qR65BreyQidh@ep-gentle-glade-au184niw-pooler.c-10.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
  },
});
