# Faz 9–16 — durum

Çıkış ölçütü: her faz kendi içinde yayınlanabilir; davranış değişiklikleri eklemeli migration'la gelir.

Durum: ✅ tamamlandı · 🟡 kısmi · ⬜ yapılacak

| Faz | Kapsam | Durum | Not |
|---|---|---|---|
| 9 | Ortak temel: tasarım belirteçleri, ortak sözleşmeler, test altyapısı | ✅ | `packages/shared` sözleşmeleri + Vitest; web'de birim test komutu hâlâ no-op |
| 10 | Web hızlı kazanımları: bakım ekranı, seri karşılama, neon şeritler, indirme sayfası | ✅ | `1.4.0` sürüm notlarında |
| 11 | Mesajlaşma v2: yanıt, düzenleme, tepki, teslim/okundu | ✅ | `0016_solid_gressill.sql`, commit `1413da4` |
| 12 | Profil v2: vitrin, sosyal bağlantılar, rozet vitrini | 🟡 | Anime + liste + bağlantı + rozet var (`0017`, `0018`); sürükle-bırak düzen, profil temaları ve istatistik kartı yok |
| 13 | Player yeniden tasarımı + SerialUpscale | 🟡 | SerialUpscale profilleri (`off/anime/balanced/cinema`) hazır ve oynatıcı menüsüne bağlı; `AnimePlayer.tsx` hâlâ tek dosya (≈1.875 satır), WebGPU yolu yok, kare süresi ölçümü yapılmadı |
| 14 | Topluluk, ayarlar, TV QR okutma | 🟡 | QR/kod eşleştirme ayarlara eklendi, `Permissions-Policy` yalnızca `/ayarlar` için `camera=(self)`. Topluluk sekmeleri ve ayar kategorileri yeniden düzenlenmedi |
| 15 | Mobil + TV uygulama v2 ve eşitlik | 🟡 | Eşitlik matrisi çıkarıldı (`docs/ozellik-esitligi.md`); yeni kabuk/sekme yapısı yapılmadı |
| 16 | Mimari ve doküman temizliği | 🟡 | Eşitlik matrisi + bu dosya yazıldı, ölü `ProfileCustomizer.tsx` kaldırıldı; büyük dosya bölme ve bağımlılık denetimi sürüyor |

## Sıradaki işler

1. **Faz 13:** `AnimePlayer.tsx` → `usePlayerEngine` + `PlayerControls` + `PlayerMenus` + `PlayerSurface`; motoru `SerialUpscale` adıyla profillere ayır (`off`, `anime`, `balanced`, `cinema`), WebGPU varsa compute yolu. Ölçüm (kare süresi, düşen kare) alınmadan hız iddiası yazılmaz.
2. **Faz 14 (kalan):** topluluk akışında “Sana göre / Son / Trend” sekmeleri, ayar kategorilerinin yeniden düzenlenmesi.
3. **Faz 15:** mobil/TV kabuğunun yeni sekme yapısı; vitrin düzenleme ve veri dışa aktarma gibi web'e özgü kalan ekranların eşitlenmesi.
4. **Faz 16 (kalan):** `tv-app.tsx` ve `messaging.ts` bölünmesi, kullanılmayan paket denetimi, `docs/plans/faz0–8` notlarının arşivlenmesi (ADR'ler silinmez).

## Doğrulama

- Web: `pnpm check:imports && pnpm lint && pnpm typecheck && pnpm test && pnpm build`
- Mobil: `npm --prefix apps/mobile run typecheck`
- Şema: `pnpm --filter @serialanime/db db:generate` → migration commit edilir, üretimde Vercel uygular.
