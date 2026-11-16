import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Capacitor WebView dosyaları file:// üzerinden açar: base "./" ve hash tabanlı yönlendirme gerekir.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
  },
});
