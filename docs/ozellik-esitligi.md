# Özellik eşitliği matrisi

Web, mobil uygulama ve Android TV aynı backend'i (`/api/app/*` + iş kuralları) kullanır. Bu dosya
hangi özelliğin nerede bulunduğunu tek yerde gösterir; yeni ekran eklerken burayı güncelle.

Durum: ✅ tam · 🟡 kısmi (okuma var, yazma yok vb.) · ⛔ yok

| Özellik | Web | Mobil | TV | Durum |
|---|---|---|---|---|
| Ana sayfa, raflar, izlemeye devam | `/` | `(tabs)/index.tsx` | `TvHome` | ✅ |
| Keşfet / katalog | `/anime` | `(tabs)/kesfet.tsx` | `TvHome` rafları | ✅ |
| Arama | Üst çubuktaki arama katmanı (`SearchOverlay`, `/api/search` sekme başına) | `arama.tsx` | `TvSearch` | ✅ |
| Anime detayı | `/anime/[slug]` | `anime/[id].tsx` | `TvDetail` | ✅ |
| Oynatıcı + bölüm ilerlemesi | `/anime/[slug]/bolum/[n]` | `izle/[animeId]/[episode].tsx` | `PlayerView` | ✅ |
| Kitaplık | `/listelerim` | `(tabs)/kitaplik.tsx` | ⛔ | ✅ / ⛔ |
| Özel listeler | `/listelerim/listeler`, `/liste/[slug]` | `listelerim.tsx`, `liste/[id].tsx` | ⛔ | ✅ / ⛔ |
| Topluluk akışı | `/topluluk` (Sana göre / Son / Trend) | `(tabs)/topluluk.tsx` (aynı sekmeler) | ⛔ | ✅ / ⛔ |
| Gönderi + yanıtlar | `/topluluk/gonderi/[postId]` | `gonderi/[id].tsx` | ⛔ | ✅ / ⛔ |
| Mesajlar | `/mesajlar` | `(tabs)/mesajlar.tsx`, `mesajlar/[id].tsx` | ⛔ | ✅ / ⛔ |
| Bildirimler | `/bildirimler` | `bildirimler.tsx` | ⛔ | ✅ / ⛔ |
| Profil | `/profil`, `/u/[username]` | `(tabs)/profil.tsx`, `profil/[username].tsx` | ⛔ | ✅ / ⛔ |
| Profil vitrini (anime, rozet, liste, bağlantı) | Profilde gösterim + `/ayarlar?bolum=profil` düzenleme | Profilde gösterim + `/vitrin` düzenleme | ⛔ | ✅ |
| Ayarlar | `/ayarlar` (Hesap · Deneyim · Gizlilik ve veri) | `(tabs)/ayarlar.tsx` | ⛔ | 🟡 (bölümler web'de daha geniş) |
| Mobil kabuk | — | Alt çubuk: Ana Sayfa · Keşfet · Topluluk · Mesajlar · Profil; Ayarlar ve Kitaplık başlık menüsünde | — | ✅ |
| TV eşleştirme | `/esle/[secret]` + `Ayarlar → Cihazlar` (QR/kod) | TV'de kod üretir, telefonda onaylanır | `TvPairingScreen` | ✅ |
| Takvim | `/takvim` | `takvim.tsx` | ⛔ | ✅ / ⛔ |
| Liderlik ve seri | `/liderlik`, `/gorevler` | `liderlik.tsx`, `gorevler.tsx` | ⛔ | ✅ / ⛔ |
| Günlük seri karşılaması | `AppShell` → `StreakWelcome` (`POST /api/streak/welcome`) | `src/streak-welcome.tsx` (`POST /api/app/streak/welcome`) | ⛔ | ✅ |
| Wrapped | `/wrapped` | `wrapped.tsx` | ⛔ | ✅ / ⛔ |
| Market, görevler, davet | `/market`, `/gorevler`, `/davet` | `market.tsx`, `gorevler.tsx`, `davet.tsx` | ⛔ | ✅ / ⛔ |
| Blog | `/blog` | `blog.tsx`, `blog/[slug].tsx` | ⛔ | ✅ / ⛔ |
| Yasal metinler | `/gizlilik`, `/sartlar`, `/cerezler`, `/topluluk-kurallari`, `/dmca` | `hukuk/[slug].tsx` | ⛔ | ✅ / ⛔ |
| Moderasyon paneli | `/moderasyon` | `moderasyon/*` | ⛔ | ✅ / ⛔ |
| Veri dışa aktarma | `/api/account/export`, `Ayarlar → Veri` | `Ayarlar → Veri` (JSON dosyası + paylaşım) | ⛔ | ✅ |
| Hesap dondurma / silme | `Ayarlar → Güvenlik` | `(tabs)/ayarlar.tsx` → Tehlikeli bölge | ⛔ | ✅ |
| Sürüm notları, güncelleme | `/surum-notlari`, `/api/version` | `surum-notlari.tsx`, `update-gate.tsx` | uygulama kabuğu | ✅ |

## Bilinen boşluklar

- **TV** bilinçli olarak salt izleme yüzeyidir: kitaplık, topluluk, mesajlar ve profil TV'de yok.
  Mesajlaşmayı TV'ye taşımak, yanıtı telefondan vermek gibi bir akış gerektirir (platform kısıtı).
- **Profil vitrini** mobilde `/vitrin` ekranından düzenlenir; sunucu kuralları web ile aynıdır
  (`/api/app/showcase`).
- **Veri dışa aktarma** mobilde JSON dosyası üretip sistem paylaşım sayfasına verir; dosya
  uygulamanın geçici klasöründe durur, kalıcı arşiv değildir.
- **Topluluk akışı sekmeleri** iki yüzeyde de vardır (Sana göre / Son / Trend); mobil ilk açılışta
  kronolojik akışla başlar, sıralama `/api/app/community?sort=` ile sunucudan istenir.
- Web'de `apps/mobile` ile aynı iş kuralı iki yerde yazılmamalı: ortak mantık `packages/shared`
  veya `apps/web/lib` içinde kalır, mobil bunu `/api/app/*` üzerinden tüketir.

## Görüntü iyileştirme (SerialUpscale) sınırları

Bugünkü motor `apps/web/lib/player/enhancer.ts` içindedir ve **yalnızca web'dedir**:

- WebGL2 ile çalışır (8 komşulu unsharp mask + hareket farkına göre kare harmanlama).
- Profiller: `off`, `anime`, `balanced`, `cinema` (`packages/shared/src/upscale.ts`). Profil,
  keskinleştirme şiddetini ve harman ağırlığını belirler; oynatıcı menüsünden seçilir ve cihazda
  saklanır. Eski `EnhanceMode` (`off`/`sharp`/`smooth`) sözleşmesi geçiş için korunuyor.
- WebGPU compute yolu henüz yok; motor WebGL2'ye düşer.
- WebGL2 yoksa motor sessizce devre dışı kalır; video normal gösterilir.
- Mobil/TV'de çalışmaz: `expo-video` kare erişimi vermez. Eşitlik için Android Media3/OpenGL
  filtresi ve iOS video composition ayrı bir iş paketidir.
