# Faz 0 — Temel: plan ve durum

Çıkış kriteri (starter prompt Bölüm 16): boş kabuk prod'da, Lighthouse mobile ≥ 95, CI yeşil.

Durum işaretleri: ✅ yazıldı · 🟡 yazıldı ama henüz çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| Monorepo (pnpm + Turborepo, `apps/web`, `packages/shared`) | 🟡 | `pnpm install` ile ilk kurulum ve kilit dosyası gerekli |
| TypeScript strict taban ayar | 🟡 | |
| CI (lint, typecheck, test, build) | 🟡 | `.github/workflows/ci.yml`; ilk PR'da çalışacak |
| PR şablonu, ADR şablonu, ADR 0001–0002 | ✅ | |
| Ortam değişkeni şablonu (`.env.example`) | ✅ | |
| Tasarım token'ları (Kâğıt / Gece / AMOLED, OKLCH) | 🟡 | `apps/web/app/globals.css` |
| Kabuk: üst çubuk (kaydırınca gizlenir), alt çubuk (4 sekme), mega menü, bildirim paneli, arama katmanı | 🟡 | Veri yok, boş durumlar var |
| Input zoom önlemi (16 px), safe-area, `100dvh`, pinch-zoom açık | 🟡 | Gerçek iOS/Android cihazda denenmeli |
| Tema seçici (Sistem/Açık/Koyu/AMOLED) + yanıp sönme önleyici script | 🟡 | |
| PWA temeli: manifest, ikonlar, minimal service worker | 🟡 | Serwist: ADR 0002 |
| Güncelleme sistemi iskeleti (`/api/version`, "Güncelleme geldi" sheet, cache temizleme, chunk hatası yakalama) | 🟡 | DB'li sürüm yönetimi Faz 7 |
| Sürüm modeli + birim testleri (`packages/shared`) | 🟡 | `bumpVersion`, kanal doğrulama |
| Güvenlik başlıkları | ✅ | CSP (nonce) Faz 8 |
| Vercel projeleri (preview/prod) | ⬜ | GitHub reposu oluşturulunca bağlanacak |
| Playwright + axe-core (kabuk için e2e/a11y) | ⬜ | Faz 0 kapanışından önce eklenecek |
| Lighthouse CI (mobil ≥ 95) ve bundle boyutu eşiği | ⬜ | Ölçüm yok; ilk build sonrası eşikler belirlenir |
| Serwist ile precache/offline | ⬜ | ADR 0002 |
| `apps/realtime` (Cloudflare Worker) | ⬜ | Faz 5 |

## Doğrulanması gereken varsayımlar
- Bağımlılık sürümleri (`next` 16, `tailwindcss` 4, `eslint-config-next` 16, `lucide-react`, `@radix-ui/react-dialog`)
  kayıt defterinde bu aralıklarla var mı; ESLint flat config içe aktarma yolları (`eslint-config-next/core-web-vitals`).
- `next/font/google` ile `Bricolage_Grotesque` ve `Figtree` için `latin-ext` alt kümesi.
- Tailwind v4 `@utility`, `@theme inline` sözdizimi ve `rounded-card` / `rounded-sheet` gibi özel yarıçap yardımcıları.
