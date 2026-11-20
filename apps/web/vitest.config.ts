import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Web'de testler saf modüller ve sunucu yardımcıları için.
 *
 * `server-only` paketi Next.js dışında import edilir edilmez hata attığı için boş bir modüle
 * yönlendirilir; test edilen dosya yine yalnızca sunucuda kullanılır, bu yalnızca test ortamıdır.
 */
export default defineConfig({
  resolve: {
    alias: {
      "server-only": fileURLToPath(new URL("./test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts", "components/**/*.test.ts"],
    reporters: "default",
  },
});
