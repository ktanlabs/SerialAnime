import { defineConfig } from "drizzle-kit";
import ws from "ws"; // 1. WebSocket kütüphanesini içe aktarın

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { 
    // Buraya kendi Neon bağlantı adresinizi yapıştırdınız
    url: "postgresql://neondb_owner:npg_qR65BreyQidh@ep-gentle-glade-au184niw-pooler.c-10.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require" 
  },
  // 2. Drizzle'a build sırasında WebSocket kullanmasını söyleyin
  driver: "aws-data-api" as any, // Drizzle Kit 0.22+ sürümlerinde veya Neon sürücüsünde bazen gerekebilir
  // Ancak en garanti yöntem alt kütüphaneye ws enjekte etmektir veya alternatif olarak:
});
