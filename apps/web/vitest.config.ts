import { defineConfig } from "vitest/config";

/** Web'de testler saf modüller için: sunucuya/veritabanına bağlanan dosyalar test edilmez. */
export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts", "components/**/*.test.ts"],
    reporters: "default",
  },
});
