# Faz 1 — Analiz, tasarım sistemi ve teknik plan

- Durum: Faz 1 tamamlandı, Faz 2 başladı
- Tarih: 2026-11-22
- Dayanak: `docs/proje-gelistirme-talimati.md` §3 (analiz), §4 (tasarım), §21 (fazlar)
- İlgili: `docs/tasarim-sistemi.md`, ADR 0024

Bu plan talimatın Faz 1 maddelerini kapatır: **mevcut proje analizi**, **tasarım sistemi**,
**teknik geliştirme planı** ve **kütüphane değerlendirmesi**. Planlama aşamasında takılıp
kalmamak için her başlık "karar + sıradaki iş" olarak yazıldı.

---

## 1. Mevcut mimari (ölçülen durum)

| Katman          | Durum                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Web             | Next.js 16 (App Router, RSC), React 19, Tailwind v4, TypeScript 5.9                                                      |
| UI primitifleri | shadcn tabanlı `components/ui`; `@base-ui/react` 1.9 + `@radix-ui/react-dialog` (Sheet)                                  |
| Stil            | `app/globals.css`: OKLCH semantik tokenlar, 3 tema, hareket katmanı (~1.370 satır)                                       |
| Veri            | Neon Postgres + Drizzle (`packages/db`), 19 migration; katalog 8.359 anime                                               |
| Kimlik          | Better Auth (+ passkey, Google), yaş kapısı, onboarding                                                                  |
| Oynatıcı        | `AnimePlayer` → `usePlayerEngine` + `PlayerControls` + `PlayerMenus` + `PlayerSurface`; HLS.js; SerialUpscale profilleri |
| Topluluk        | Gönderi/yorum/tepki, takip, şifreli DM (v1), bildirim yoklama                                                            |
| Gamification    | XP, kredi, market, rozet, streak, görev, wrapped                                                                         |
| Mobil/TV        | `apps/mobile` (Expo), TV salt izleme; web ile ortak sözleşmeler `packages/shared`                                        |
| Test            | Vitest (web/shared/db), PGlite şema testi, Playwright E2E (44 senaryo)                                                   |

Sayfa sayısı ve yollar: ana sayfa, katalog, anime detay, bölüm/oynatıcı, keşfet, arama,
listelerim, topluluk, mesajlar, profil, ayarlar, market, görevler, liderlik, takvim, blog,
duyurular, DMCA, hata bildir, yönetim panelleri.

---

## 2. Faz 1 bulguları

### 2.1 Güçlü yönler (korunacak)

- Semantik token seti ve üç tema gerçekten çalışıyor; kullanıcı vurgu rengini değiştirebiliyor.
- Editoryal rubrik (`SectionBlock`) dört sayfaya yayıldı; sayfalar aynı ritmi paylaşıyor.
- Erişilebilirlik taraması (24 yol × 4 genişlik) ve kontrast taraması (8 sayfa × 2 genişlik ×
  3 tema, 1.922 metin) ölçümle kapatıldı; kalan tek bulgu ölçülemez afiş metni.
- Oynatıcı sorumluluklarına ayrıldı; `AnimePlayer` 1.808 → 172 satır.
- Test altyapısı var: saf mantık Vitest, şema PGlite, kritik akışlar Playwright.

### 2.2 Boşluklar (bu planın kapsamı)

| #   | Boşluk                                                                            | Etki                                                               | Karar                                                              |
| --- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| 1   | Tasarım sistemi yazılı değildi; tokenlar yalnızca CSS'te                          | Yeni ekranlar aynı değeri yeniden uyduruyor                        | `docs/tasarim-sistemi.md` yazıldı                                  |
| 2   | Teknik plan/analiz dokümanı yoktu                                                 | Faz sırası ve doğrulama ölçütü kayıtsız                            | Bu doküman                                                         |
| 3   | Kütüphane değerlendirmesi yapılmamıştı                                            | Bağımlılık ekleme keyfî                                            | ADR 0024                                                           |
| 4   | **Toast/bildirim bileşeni yoktu** (talimat §4 zorunlu listesi)                    | Eylem geri bildirimi sayfa içi metne sıkışıyor, sessiz hata oluyor | `components/ui/toast.tsx` eklendi, davet kopyalama hatası bağlandı |
| 5   | `Input` primitifi 32 px yüksek, `md:text-sm` ile 14 px                            | Dokunma hedefi ve iOS zoom kuralıyla çelişiyor                     | 44 px + 1 rem'e çekildi                                            |
| 6   | Odak halkası kontrastı ölçülmedi                                                  | WCAG 1.4.11 riski                                                  | Faz 2 kalemi                                                       |
| 7   | E2E bu ortamda çalışmıyor (Skia fontconfig çökmesi)                               | Kritik akış doğrulaması eksik                                      | Ortam işi; uygulama hatası değil                                   |
| 8   | Oynatıcı köprüsü (`PLAYER_GITHUB_TOKEN`) ve e-posta (`RESEND_API_KEY`) anahtarsız | Gerçek uçtan uca akış sınanamıyor                                  | Anahtar sağlanınca                                                 |
| 9   | Bileşen galerisi yok                                                              | Tasarım sistemi yalnızca ekranlarda görünüyor                      | Bilinçli ertelendi (istenmedi)                                     |

---

## 3. Faz 2 — Temel UI ve tasarım sistemi

Kapsam: global layout, navigasyon, responsive yapı, design system, ortak bileşenler, tema.

### 3.1 Bu turda tamamlananlar

- [x] `docs/tasarim-sistemi.md`: token tablosu, tipografi ölçeği, boşluk/ızgara, yarıçap/gölge,
      bileşen envanteri ve durumları, hareket standardı, kırılım noktaları, erişilebilirlik
      sözleşmesi, tema altyapısı, katkı kuralları.
- [x] `docs/adr/0024-kutuphane-degerlendirmesi.md`: mevcut bağımlılıkların gerekçesi ve
      adayların reddi; "yeni runtime bağımlılık ADR ister" kuralı.
- [x] `components/ui/toast.tsx`: Base UI Toast üzerine `ToastProvider` + `useToast`; 6 sn
      otomatik kapanma, en fazla 3 bildirim, `danger` yüksek öncelik, kaydırarak kapatma,
      mobilde alt çubuğun üstünde konumlanma.
- [x] Kök yerleşimde `ToastProvider` (tema sağlayıcısının içinde, kabuğun dışında).
- [x] Davet kartındaki sessiz pano hatası artık toast ile bildiriliyor.
- [x] `Input` primitifi: 44 px yükseklik, 1 rem metin (her genişlikte).

### 3.2 Faz 2'nin kalan işleri

| İş                                        | Ölçüt                                                                                              | Not                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Odak halkası kontrastı                    | `--ring` / `--primary` odak halkası ≥ 3:1 (üç tema)                                                | `shots/design/contrast.mjs` odak durumunu da ölçecek şekilde genişletilecek |
| Toast'ın diğer sessiz hatalara bağlanması | `navigator.clipboard` ve `navigator.share` yakalama bloklarında en az bir kullanıcı geri bildirimi | PostCard, WrappedStory                                                      |
| Alan sınıflarının birleştirilmesi         | `auth/fields.tsx` + katalog süzgeçleri + `Input` tek ortak sınıf                                   | Görsel regresyon taramasıyla                                                |
| Kabuk genişliklerinin sadeleşmesi         | `WIDE_PAGE_PREFIXES` elle listesi yerine sayfa kendi genişliğini `Page width` ile bildirir         | Davranış değişmez, bakım kolaylaşır                                         |

---

## 4. Faz 3–7 yol haritası

| Faz                      | Kapsam                                                      | Bağımlılık / risk                                                                               |
| ------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 3 — İçerik ve izleme     | Ana sayfa, anime detay, oynatıcı, keşfet/arama, listeler    | Oynatıcının gerçek köprü akışı `PLAYER_GITHUB_TOKEN` gerektiriyor                               |
| 4 — Kullanıcı sistemi    | Giriş, kayıt, şifre kurtarma, onboarding, profil, ayarlar   | Google girişi ve e-posta doğrulaması canlı anahtar ister                                        |
| 5 — Sosyal sistem        | Topluluk, gönderi, takip, mesajlaşma, bildirim merkezi      | Gerçek zamanlı itme için realtime worker; E2EE kütüphanesi bilinçli olarak beklemede (ADR 0018) |
| 6 — Gamification         | Streak, başarım, seviye, rozet, animasyon                   | Sunucu doğrulaması olmadan iddia edilmeyecek                                                    |
| 7 — Optimizasyon ve test | SEO, performans, güvenlik, responsive, erişilebilirlik, E2E | Ölçüm altyapısı: Lighthouse CI (`lighthouserc.json`) + Playwright                               |

Her fazın çıkış ölçütü: çalışan, test edilebilir sonuç; ilgili testler yeşil; ölçülmeyen
performans/erişilebilirlik iddiası yok.

---

## 5. Doğrulama stratejisi

1. `pnpm --filter @serialanime/web typecheck` ve `lint` her değişiklikte.
2. `next build` davranış değişikliklerinde.
3. Playwright kritik akışlar (giriş, katalog, oynatıcı, topluluk) — ortam düzelince.
4. `shots/design/audit.mjs` (taşma, adsız bağlantı, 16 px altı alan, `alt`, `h1`, konsol) ve
   `shots/design/contrast.mjs` (metin ve odak kontrastı) tasarım değişikliklerinde.
5. Manuel kontrol listesi: `docs/test-kontrol-listesi.md`.

## 6. Riskler

| Risk                                      | Etki                                 | Azaltım                                                                                 |
| ----------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------- |
| Skia/fontconfig çökmesi E2E'yi kilitliyor | Kritik akış doğrulanamıyor           | Font yığını tam kurulunca tam suite; o zamana kadar birim + derleme + tarayıcı taraması |
| Anahtarsız entegrasyonlar                 | Oynatıcı/e-posta uçtan uca sınanamaz | Eksikliği gizlemeden raporla; anahtar gelince doğrula                                   |
| Bağımlılık şişmesi                        | Paket boyutu, bakım yükü             | ADR 0024 kuralı: yeni runtime bağımlılık gerekçeli olacak                               |
| Tasarım sistemi belgesinin koddan sapması | İki gerçek                           | Belge koddaki değerleri taşır; token değişikliği belgeyle birlikte commit edilir        |
