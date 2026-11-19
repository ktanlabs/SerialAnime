# Özellik eşitliği matrisi

Web, mobil uygulama ve Android TV aynı backend'i (`/api/app/*` + iş kuralları) kullanır. Bu dosya
hangi özelliğin nerede bulunduğunu tek yerde gösterir; yeni ekran eklerken burayı güncelle.

Durum: ✅ tam · 🟡 kısmi (okuma var, yazma yok vb.) · ⛔ yok

| Özellik | Web | Mobil | TV | Durum |
|---|---|---|---|---|
| Ana sayfa, raflar, izlemeye devam | `/` | `(tabs)/index.tsx` | `TvHome` | ✅ |
| Keşfet / katalog | `/anime` | `(tabs)/kesfet.tsx` | `TvHome` rafları | ✅ |
| Arama | `/arama` | `arama.tsx` | `TvSearch` | ✅ |
| Anime detayı | `/anime/[id]` | `anime/[id].tsx` | `TvDetail` | ✅ |
| Oynatıcı + bölüm ilerlemesi | `/izle/...` | `izle/[animeId]/[episode].tsx` | `PlayerView` | ✅ |
| Kitaplık | `/listelerim` | `(tabs)/kitaplik.tsx` | ⛔ | ✅ / ⛔ |
| Özel listeler | `/listelerim/listeler`, `/liste/[id]` | `listelerim.tsx`, `liste/[id].tsx` | ⛔ | ✅ / ⛔ |
| Topluluk akışı | `/topluluk` | `(tabs)/topluluk.tsx` | ⛔ | ✅ / ⛔ |
| Gönderi + yanıtlar | `/topluluk/gonderi/[id]` | `gonderi/[id].tsx` | ⛔ | ✅ / ⛔ |
| Mesajlar | `/mesajlar` | `(tabs)/mesajlar.tsx`, `mesajlar/[id].tsx` | ⛔ | ✅ / ⛔ |
| Bildirimler | `/bildirimler` | `bildirimler.tsx` | ⛔ | ✅ / ⛔ |
| Profil | `/profil`, `/u/[username]` | `(tabs)/profil.tsx`, `profil/[username].tsx` | ⛔ | ✅ / ⛔ |
| Profil vitrini (anime, rozet, liste, bağlantı) | Profilde gösterim + `/ayarlar?bolum=profil` düzenleme | Profilde gösterim; düzenleme yok | ⛔ | 🟡 |
| Ayarlar | `/ayarlar` | `(tabs)/ayarlar.tsx` | ⛔ | 🟡 (bölümler web'de daha geniş) |
| TV eşleştirme | `/esle/[secret]` + `Ayarlar → Cihazlar` (QR/kod) | TV'de kod üretir, telefonda onaylanır | `TvPairingScreen` | ✅ |
| Takvim | `/takvim` | `takvim.tsx` | ⛔ | ✅ / ⛔ |
| Liderlik ve seri | `/liderlik`, `/gorevler` | `liderlik.tsx`, `gorevler.tsx` | ⛔ | ✅ / ⛔ |
| Wrapped | `/wrapped` | `wrapped.tsx` | ⛔ | ✅ / ⛔ |
| Market, görevler, davet | `/market`, `/gorevler`, `/davet` | `market.tsx`, `gorevler.tsx`, `davet.tsx` | ⛔ | ✅ / ⛔ |
| Blog | `/blog` | `blog.tsx`, `blog/[slug].tsx` | ⛔ | ✅ / ⛔ |
| Yasal metinler | `/hukuk/[slug]` | `hukuk/[slug].tsx` | ⛔ | ✅ / ⛔ |
| Moderasyon paneli | `/moderasyon` | `moderasyon/*` | ⛔ | ✅ / ⛔ |
| Veri dışa aktarma | `/api/account/export`, `Ayarlar → Veri` | ⛔ | ⛔ | 🟡 yalnızca web |
| Hesap dondurma / silme | `Ayarlar → Güvenlik` | `(tabs)/ayarlar.tsx` üzerinden çıkış | ⛔ | 🟡 |
| Sürüm notları, güncelleme | `/surum-notlari`, `/api/version` | `surum-notlari.tsx`, `update-gate.tsx` | uygulama kabuğu | ✅ |

## Bilinen boşluklar

- **TV** bilinçli olarak salt izleme yüzeyidir: kitaplık, topluluk, mesajlar ve profil TV'de yok.
  Mesajlaşmayı TV'ye taşımak, yanıtı telefondan vermek gibi bir akış gerektirir (platform kısıtı).
- **Profil vitrini** mobilde yalnızca gösterilir; düzenleme web ayarlarındadır.
- **Veri dışa aktarma** ve **hesap silme** mobilde yok.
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
