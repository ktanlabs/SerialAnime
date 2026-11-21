# Faz 9–16 — durum

Çıkış ölçütü: her faz kendi içinde yayınlanabilir; davranış değişiklikleri eklemeli migration'la gelir.

Durum: ✅ tamamlandı · 🟡 kısmi · ⬜ yapılacak

| Faz | Kapsam | Durum | Not |
|---|---|---|---|
| 9 | Ortak temel: tasarım belirteçleri, ortak sözleşmeler, test altyapısı | ✅ | `packages/shared` sözleşmeleri + Vitest; web'de de Vitest bağlandı (`apps/web/vitest.config.ts`, `pnpm --filter @serialanime/web test`). Sunucusuz saf mantık test edilir: oynatıcı tercih deposu + hesap senkronu, kaynak sağlık sıralaması ve süre biçimlendirme (`lib/player/sources.ts`), bölüm gruplama, bildirim kategori susturma. Arama katlama `packages/shared/src/search-fold.ts` içinde testli; SQL tarafı (`packages/db/src/search.ts`) **gerçek Postgres'te** PGlite (wasm) ile 9 testle doğrulanıyor — Neon'a bağlanmadan `translate`/`ilike` davranışı ölçülüyor |
| 10 | Web hızlı kazanımları: bakım ekranı, seri karşılama, neon şeritler, indirme sayfası | ✅ | `1.4.0` sürüm notlarında |
| 11 | Mesajlaşma v2: yanıt, düzenleme, tepki, teslim/okundu | ✅ | `0016_solid_gressill.sql`, commit `1413da4` |
| 12 | Profil v2: vitrin, sosyal bağlantılar, rozet vitrini | ✅ | Anime (3) + public liste + 4 bağlantı (`0017`) + rozet vitrini (`0018`); web ve mobil düzenleyici aynı kuralları kullanıyor. Vitrindeki sıra ↑/↓ düğmeleriyle değiştirilir (web ve mobil). İzleme istatistik kartı (`lib/profile/stats.ts`) bölüm, süre, tamamlanan seri, puan ortalaması ve favori türü gerçek `watch_progress`/`library_entries` verisinden gösterir; kendi profilinde ve `/u/[username]`de (gizli hesapta gizlenir) çıkar. Profil temaları market kozmetikleriyle karşılanıyor |
| 13 | Player yeniden tasarımı + SerialUpscale | 🟡 | SerialUpscale profilleri (`off/anime/balanced/cinema`) hazır ve oynatıcı menüsüne bağlı; tercih deposu (`lib/player/prefs.ts`) ve kaynak yardımcıları (`lib/player/sources.ts`) bileşenden çıkarıldı. Bölüm sonunda sıradaki bölüme 5 saniyelik geri sayımla geçiş eklendi (`autoplayNextEpisode`); intro atlama ve sonraki bölüm tercihi hesaba yazılıyor (`GET/POST /api/settings/player`, `PlayerPrefsSync`), hız/sarma/görüntü profili cihazda kalıyor. WebGPU yolu yok, kare süresi ölçümü yapılmadı. Dört açılır menü `components/player/PlayerMenus.tsx`e (313 satır), alt kontrol çubuğu `components/player/PlayerControls.tsx`e (277 satır) ayrıldı; motor `components/player/usePlayerEngine.ts` (1.145 satır: ağ/akış çözme, HLS, ilerleme kaydı, otomatik oynatma, klavye-dokunma girdisi), yüzey `components/player/PlayerSurface.tsx` (368 satır: video/tuval, yükleme-hata-başlatma katmanları, merkez düğmeler, bölüm sonu teklifi); `AnimePlayer.tsx` 1.808 → **172 satır** ve yalnızca parçaları yerleştiriyor. Menü, çubuk ve oynatma `e2e/oynatici.spec.ts`te masaüstü + mobilde gerçek MP4 ile sınanıyor (menü açılışı, hız seçimi, çubuktan sarma, ilerleme kaydı, engelli bölüm). WebGPU compute yolu ve kare süresi ölçümü yok |
| 14 | Topluluk, ayarlar, TV QR okutma | ✅ | Topluluk akışında **Sana göre / Son / Trend** sekmeleri (`sort` + offset imleci, `/api/posts?sort=`, mobilde `/api/app/community?sort=`), ayarlar **Hesap · Deneyim · Gizlilik ve veri** olarak gruplandı; QR/kod eşleştirmesi ve `/ayarlar` için `camera=(self)` istisnası önceki turda geldi |
| 15 | Mobil + TV uygulama v2 ve eşitlik | ✅ | Alt çubuk v2: Ana Sayfa · Keşfet · Topluluk · Mesajlar · Profil (Ayarlar/Kitaplık başlık menüsünde). Mobilde vitrin düzenleme (`/vitrin`, `/api/app/showcase`), günlük seri karşılaması (`src/streak-welcome.tsx`, `/api/app/streak/welcome`) ve veri dışa aktarma (`Ayarlar → Veri`). TV bilinçli olarak salt izleme yüzeyi |
| 16 | Mimari ve doküman temizliği | ✅ | `messaging.ts` → `devices.ts`, `tv-app.tsx` → `tv-kit` + `tv-pairing` + `tv-search` (1.625 → 1.026 satır), `AnimePlayer.tsx` → `lib/player/prefs.ts` + `lib/player/sources.ts` (1.875 → 1.735 satır), `library.ts` → `lib/library/search-fold.ts` (saf arama yardımcıları, `server-only` yok), faz0–8 notları `plans/arsiv/`e taşındı, bağımlılık denetimi yapıldı |

## Sıradaki işler

1. **Faz 13 (kalan):** `AnimePlayer.tsx` → `usePlayerEngine` + `PlayerControls` + `PlayerMenus` + `PlayerSurface`; WebGPU varsa compute yolu. Dosya 1.875 satır ve efektler/ref'ler sıkı bağlı; bölme tarayıcıda oynatma doğrulanmadan yapılmamalı. Ölçüm (kare süresi, düşen kare) alınmadan hız iddiası yazılmaz.
2. **Kütüphane:** `/listelerim` başlıkta arama (`?q=`, Türkçe karakterden bağımsız: `translate` ile `ş→s`, `ı→i`, `â→a`), dört sıralama (`?sirala=updated|title|rating|score`) ve sekme sayaçları sunar; `/takvim?benim=1` yalnızca kütüphanedeki animelerin yayınlarını gösterir.
   **Başlık araması tek kural** (`lib/search/title-match.ts`): kütüphane ve genel arama (üst arama kutusu, `/api/search`, mobil `/api/app/search`) aynı katlanmış eşlemeyi kullanır; sıralamada “arananla başlayan” öne alınırken de aynı katlama uygulanır. Türkçe klavyesi olmayan kullanıcı “singeki” yazınca “Şingeki”yi bulur.
   **Katalog araması**: `/anime?q=` süzgeci (tür/biçim/sezon/yıl ile birlikte, sayfalı) ve arama katmanında “Katalogda tüm sonuçları gör” bağlantısı; sözleşme `parseBrowseFilters` içinde (`BROWSE_QUERY_MAX` ile kırpılır, arama sonuç sayfası dizine girmez).
3. **WebGPU ve ölçüm:** SerialUpscale için kare süresi ölçümü ve WebGPU compute yolu.

## Bağımlılık denetimi

Kaynakta geçmeyen paket taraması (scripts, JSX ve config dosyaları dahil) sonucu: **kaldırılacak
paket yok**. `react-dom`, `next`, `typescript`, `turbo`, `prettier`, `wrangler` gibi araçlar
kaynaktan çok komut/derleme üzerinden kullanılıyor; `shadcn` yalnızca `components.json` şeması ve
`npx shadcn` akışı için duruyor. `expo-*` paketleri autolinking ile bağlanıyor.

## Doğrulama

- Web: `pnpm check:imports && pnpm lint && pnpm typecheck && pnpm test && pnpm build`
- Web birim testleri (`pnpm --filter @serialanime/web test`, Vitest, node ortamı): yalnızca
  veritabanı/tarayıcı gerektirmeyen modüller. `server-only` test ortamında boş modüle yönlendirilir
  (`apps/web/test/server-only-stub.ts`), böylece medya jetonu gibi sunucu yardımcıları da test edilir.
  Kapsam: oynatıcı tercihleri ve kaynak sıralaması, medya imzası, bölüm gruplama, bildirim
  kategorileri ve API giriş doğrulaması (`parsePositiveInt`, `readJsonObject`).
- Worker testleri (`pnpm --filter @serialanime/realtime test`): bağlantı jetonu doğrulaması (imza,
  süre, gövde alanları) ve CORS köken denetimi.
- Sorgu testleri (`pnpm --filter @serialanime/db test`): PGlite ile bellek içi Postgres; katalog
  tablosunun ilgili sütunları kurulur, üretimdeki sorgu kurucuları çalıştırılır ve **19 migration'ın
  tamamı** sırayla uygulanıp sonuç şema denetlenir (Neon'a bağlanmadan).
- Katman kuralı: saf metin kuralları `packages/shared`, SQL kurucuları `packages/db`, ekran/akış
  `apps/web`. Arama kuralları bu yüzden web'de değil bu iki pakette durur.
- Mobil: `npm --prefix apps/mobile run typecheck`
- Şema: `pnpm --filter @serialanime/db db:generate` → migration commit edilir, üretimde Vercel uygular.
