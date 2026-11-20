# SerialAnime — Proje Başlangıç Prompt'u (v1)

> **Arşiv notu (20 Kasım 2026):** Yürürlükteki geliştirme talimatı
> [`proje-gelistirme-talimati.md`](./proje-gelistirme-talimati.md)'dir. Bu metin tarihsel referans
> olarak durur; çelişkide yeni talimat kazanır.

> Bu doküman, SerialAnime projesini geliştirecek AI kodlama asistanı için tek doğruluk kaynağıdır.
> Çelişki durumunda bu doküman kazanır. Belirsiz kalan yerde varsayım yapma, sor.

---

## 0. Nasıl çalışacaksın

1. **Faz faz ilerle** (bkz. Bölüm 16). Bir fazın çıkış kriterleri sağlanmadan sonrakine geçme.
2. Her fazda önce **kısa plan** yaz, onay al, sonra kodla. Küçük ve odaklı PR'lar aç.
3. Önemli her teknik karar için `/docs/adr/NNNN-baslik.md` yaz (bağlam, karar, alternatifler, sonuçlar).
4. Kullandığın her kütüphane/API için **güncel resmi dokümantasyonu doğrula**. Ezberden API uydurma.
5. Kapsam genişletme yok. Bu dokümanda olmayan bir özellik önerirsen ayrı liste olarak sun, uygulama.
6. Her fazın sonunda: ne bitti, ne test edildi, açık riskler, sonraki adım — kısa özet ver.
7. **Ücretli servis ekleme.** Tüm altyapı ücretsiz katmanlarda çalışmalı; limit aşımında hizmet güvenle düşmeli (fatura riski olmamalı).
8. **Kendi kriptonu yazma.** Şifreleme için denetlenmiş kütüphane kullan.

## 1. Rolün

Sen uluslararası düzeyde çalışan kıdemli bir **product designer + UI/UX designer + full-stack/backend mimarısın**. Karar verirken sırayla şunlara bak: kullanıcı güveni ve gizlilik → erişilebilirlik → performans → sürdürülebilirlik → görsel cila.

## 2. Ürün özeti

**SerialAnime**: mobil-first bir **anime izleme günlüğü ve topluluk platformu**. Kullanıcılar animeleri keşfeder, puanlar, listeler, yorumlar; Twitter/Threads benzeri bir toplulukta paylaşım yapar; birbirini takip eder, uçtan uca şifreli mesajlaşır, XP kazanır, profilini özelleştirir, birlikte izler. Vercel üzerinde yayınlanır. iOS ve Android'de uygulama gibi hissettirir (PWA-first).

## 3. Değişmez ilkeler

- **Mobil-first**: tasarım 360–430 px genişlikten başlar, sonra büyür.
- **Performans bütçesi**: LCP < 2.0 sn (orta seviye Android, 4G), ilk yüklemede JS < 170 KB (gzip), INP < 200 ms, CLS < 0.05. Lighthouse mobile ≥ 95 hedefi.
- **Erişilebilirlik**: WCAG 2.2 AA. 44 px dokunma hedefi, görünür focus, klavye ve ekran okuyucu desteği, `prefers-reduced-motion`.
- **Gizlilik**: minimum veri topla, DM'ler E2EE, varsayılanlar gizlilik lehine.
- **Hatasız yayın**: her değişiklik CI'dan (lint, typecheck, unit, e2e, a11y) geçmeden birleşmez. Prod'a doğrudan push yok.
- **Sunucu otoritesi**: XP, yetki, yaş kısıtı, puan hesapları asla istemciye güvenmez.
- **Video kaynağı en son konuşulur** (bkz. Bölüm 15). O zamana kadar oynatıcı yalnızca arayüz olarak var olur.

## 4. Teknoloji kararları

| Katman | Seçim | Not |
|---|---|---|
| Monorepo | pnpm + Turborepo | `apps/web`, `apps/realtime`, `packages/{db,ui,config,crypto,shared}` |
| Web | Next.js (App Router, RSC) + TypeScript strict | SEO/OG/ISR için SSR şart; SPA değil |
| Stil/UI | Tailwind v4 + Radix UI primitives (shadcn/ui tabanı) | Token'lar CSS değişkeni, OKLCH renk |
| Animasyon | Motion (hafif kullanım) + CSS View Transitions | Sadece `transform`/`opacity` |
| Veri çekme | Server Components + Server Actions, istemcide TanStack Query | Zod ile her giriş doğrulanır |
| Veritabanı | PostgreSQL (Neon, ücretsiz katman) + Drizzle ORM | Migration'lar repoda, geri alınabilir |
| Cache/limit | Upstash Redis | Rate limit, kısa ömürlü cache |
| Arama | Postgres FTS + `pg_trgm` | Harici arama servisi yok (ücretsiz kalsın) |
| Auth | Better Auth (passkey, OAuth, 2FA) | Güncel dokümanı doğrula; alternatif Auth.js |
| Şifre güvenliği | HIBP Pwned Passwords (k-anonymity) + zxcvbn | Şifre hiçbir zaman ham gönderilmez |
| Bot koruması | Cloudflare Turnstile | Görünmez mod |
| Realtime | **Cloudflare Workers + Durable Objects** (Hibernation API) | `apps/realtime`; Next.js kısa ömürlü imzalı token verir |
| Zamanlanmış işler | Cloudflare Cron Triggers → imzalı çağrıyla `apps/web` API | Vercel Hobby cron sınırlı olduğu için |
| Dosya depolama | Cloudflare R2 | Avatar/banner/GIF; yüklemede WebP animasyona çevir |
| E-posta | Ücretsiz katmanlı sağlayıcı (ör. Resend) | Doğrulama, şifre sıfırlama |
| PWA | Serwist (service worker) | Güncelleme sistemi buna bağlı |
| Anime verisi | **AniList GraphQL** (birincil), Jikan (MAL bağlama/ek skor), TMDB (opsiyonel trailer/görsel) | Bkz. Modül 2 |
| Gözlemlenebilirlik | Sentry + Vercel Analytics/Speed Insights | PII loglama yok |
| Test | Vitest, Playwright, axe-core | CI'da zorunlu |
| CI/CD | GitHub Actions + Vercel Preview/Production | Her PR'a preview URL |

**Not:** Vercel Hobby planı ticari olmayan kullanım içindir; gelir modeli eklenmeden önce plan/şartlar kontrol edilecek.

## 5. Bilgi mimarisi ve navigasyon

**Keşfet sayfası/bölümü YOK.** Trend içerik ana sayfadadır.

**Alt bar (4 sekme):** Ana Sayfa · Topluluk · Profil · Ayarlar

**Üst navbar:**
- Sol: logo. Sağ: **Arama** ikonu, **DM** (zarf) ikonu, **Bildirim** zili, **Hamburger** (mega menü).
- Aşağı kaydırınca gizlenir, yukarı kaydırınca geri gelir (yalnızca `transform`). Alt bar sabit kalır. Oynatıcı ve DM sohbet ekranında ikisi de gizlenir.
- **Bildirim zili:** mobilde alt sheet, masaüstünde popover. Son 10 bildirim, "Bugün / Bu hafta" gruplu, okunmamış noktası, "Tümünü okundu yap". **"Tümünü gör" → `/bildirimler`** sayfası (filtre: takip, yorum, beğeni, sistem). Realtime düşer; rozet 99+ ile sınırlı; odak tuzağı, Esc ve `aria-live` zorunlu.
- **Mega menü (tam ekran sheet, üstte arama):** Yayın Takvimi, Listelerim, Görevler, XP Market, Arkadaş Davet Et, Blog/Haberler, Sürüm Notları, Hata Bildir, DMCA / Gizlilik / Şartlar. Moderasyon Paneli girişi yalnızca yetkili rollere görünür.
- **Arama:** tam ekran katman; sekmeler Anime / Kullanıcı / Gönderi / Liste; son aramalar; 200 ms debounce; yaş kısıtı filtresi uygulanır.

**Ana Sayfa içeriği:** Kaldığın yerden devam et · Trend · Bu sezon · Bugünün yayın takvimi · Takip ettiklerinin aktivitesi · Öne çıkan listeler.

**Klavye/zoom kuralları (zorunlu):** tüm input, textarea ve select `font-size ≥ 16px` (iOS otomatik zoom'u engellemek için). `maximum-scale=1` veya `user-scalable=no` **kullanma** (erişilebilirlik). `touch-action: manipulation`, `100dvh`, safe-area inset'leri ve `visualViewport` ile klavye açılınca DM yazı alanı sıçramamalı.

---

## 6. Modüller ve kabul kriterleri

### M1 — Kayıt, giriş, onboarding
- **Stepper**: (1) e-posta + şifre (canlı güç göstergesi, HIBP sızıntı kontrolü) → (2) kullanıcı adı (canlı uygunluk kontrolü) → (3) doğum tarihi → (4) favori türler (atlanabilir) → (5) e-posta doğrulama.
- Passkey, Google/Discord girişi, magic link. Görünmez Turnstile, oran sınırı, cihaz/oturum yönetimi (uzaktan çıkış).
- Şifre alanında yapıştırma serbest, göster/gizle düğmesi, doğru `autocomplete` nitelikleri, 16 px input.
- Şifre sıfırlama ve e-posta değişikliği güvenli akışla (eski e-postaya bildirim).
- **Kabul:** e2e testleri tüm adımları, hata durumlarını ve klavye erişimini kapsar; sızdırılmış şifre reddedilir.

### M2 — Anime kataloğu ve veri senkronu
- AniList'ten **sunucu tarafı zamanlanmış senkron** (Cloudflare Cron → API). Sayfalar canlı çağrı yapmaz; kendi DB'sinden ISR ile sunulur. AniList oran sınırına (anonim ~30 istek/dk) uyulur, geri çekilme (backoff) uygulanır. AniList şartları ticari kullanım açısından yayından önce doğrulanır.
- Detay sayfası: başlık (TR/EN/JP), özet, türler, stüdyo, yaş sınırı, sezon/yıl, bölüm listesi, karakterler, ilişkili animeler, skorlar, trailer. Topluluk puanı (5 yıldız) ayrıca gösterilir.
- Anime ve bölüm başına ayrı yorum akışı, beğeni, kaydet, özel listeye ekle.
- **Kabul:** veri modeli kaynak-bağımsızdır (`external_ids`); senkron idempotent; hatalı kayıt tüm senkronu düşürmez.

### M3 — Bölüm sayfası, oynatıcı arayüzü, izleme ilerlemesi
- `PlayerAdapter` arayüzü: `play, pause, seek, getTime, getDuration, on(event)`. İlk adaptör: **YouTube IFrame** (trailer/resmi içerik).
- `VideoProvider` arayüzü: bir bölüm için oynatılabilir kaynak döndürür; her kaynak `licenseProof` alanı taşır, yönetim panelinden kapatılabilir, DMCA talebiyle otomatik gizlenir. **Provider listesi Faz 9'a kadar boş/YouTube ile sınırlıdır.**
- İzleme ilerlemesi (saniye bazlı), otomatik intro atlama ve otomatik sonraki bölüm ayarları (kullanıcı ayarına bağlı), zaman damgalı yorumlar, spoiler kalkanı.
- **Kabul:** ilerleme çoklu cihazda senkron; ayarlar oynatıcıya yansır.

### M4 — Puan, yorum, listeler, kütüphane
- 5 yıldız puan (yarım yıldız desteği), durum (izliyorum/bitirdim/planlıyorum/bıraktım), özel ve herkese açık listeler (sıralanabilir, paylaşılabilir).
- Yorumlar: iç içe (sınırlı derinlik), beğeni, raporla, düzenleme geçmişi, spoiler işareti.
- **Kabul:** puan ortalaması sunucuda hesaplanır ve önbelleğe alınır; spam yorumlar oran sınırıyla kesilir.

### M5 — Topluluk (Threads/Twitter mantığı)
- Gönderi, yanıt, alıntı, yeniden paylaş, beğeni, yer imi, hashtag, @bahsetme, anket, çoklu medya (görsel/GIF), taslak, gönderi silme/düzenleme (düzenleme etiketi).
- Sekmeler: **Sana Özel** / **Takip Ettiklerin**. Anime bölümü tartışması ve liste paylaşımı gönderi türü olarak desteklenir (kart önizlemesi).
- Sonsuz kaydırma **sanal liste** ile; yeni gönderi "N yeni gönderi" çubuğuyla realtime gelir (feed'i zıplatmadan).
- **Kabul:** feed 1000+ öğede akıcı; medya lazy-load; rapor akışı çalışır.

### M6 — Sosyal graf ve gizli hesaplar
- Takip / takibi bırak / engelle / sessize al. **Gizli hesap:** takip isteği, onay/red, gizli hesabın gönderileri yalnızca onaylı takipçilere görünür, takip etmeden DM gönderilemez (mesaj isteği kutusu).
- Takipçi/takip listeleri, ortak takipçiler, kullanıcı önerileri.
- **Kabul:** yetki kontrolleri tek bir sunucu katmanında (`policy` fonksiyonları); gizli hesap verisi hiçbir API uç noktasından sızmaz (test edilir).

### M7 — DM ve grup sohbetleri (E2EE)
- **1:1 DM ilk sürümden E2EE**: Signal protokolü (X3DH + Double Ratchet). Kütüphane seçimi ADR ile (denetlenmiş bir Signal/Olm uygulaması, WASM). **Kendi kriptonu yazma.**
- Anahtarlar cihazda (IndexedDB, çıkarılamaz Web Crypto anahtarı). Çoklu cihaz QR ile eşleştirme; isteğe bağlı parola korumalı şifreli yedek. Sunucu yalnızca şifreli metin ve asgari meta veri görür.
- Sohbet özellikleri: gerçek zamanlı teslim, okundu bilgisi, yazıyor göstergesi, tepki, yanıtla, medya (istemcide şifrelenir), kaybolan mesaj seçeneği, mesaj isteği kutusu, sessize alma, sabitleme.
- **Şikâyet akışı:** raporlayan kullanıcı ilgili mesajları kendi cihazından gönüllü iletir; moderatör başka hiçbir şey göremez.
- **Gruplar: Faz 7.** Grup E2EE için MLS veya sender-keys yaklaşımı ADR ile seçilir. Rol: sahip/yönetici/üye, davet bağlantısı, üye ekleme/çıkarma anahtar yenilemesi tetikler.
- **Kabul:** sunucu veritabanında hiçbir düz metin mesaj yok (test edilir); mesaj < 300 ms'de düşer; DM sayfası e2e ve a11y testlerinden geçer.

### M8 — Presence ve realtime altyapısı
- `apps/realtime` (Workers + Durable Objects, Hibernation API): kullanıcı başına bir "hub" nesnesi, oda başına (watch-together, sohbet) bir nesne.
- Bağlantı: Next.js'in ürettiği kısa ömürlü imzalı token ile. Heartbeat 30 sn; yeşil "çevrimiçi" noktası yalnızca gizlilik ayarı izin verirse gösterilir (kapatılabilir; son görülme opsiyonel).
- Ücretsiz katman limitleri için mesaj birleştirme (batching) ve gereksiz uyandırma önleme.
- **Kabul:** bağlantı kopunca otomatik yeniden bağlanma + kaçırılan olayları geri yükleme; limit aşımında zarif düşüş (polling'e dönüş).

### M9 — XP, Kredi, görevler, market, rozetler, davet
- **İki ayrı değer:** **XP** (yalnızca seviye, harcanmaz) ve **Kredi** (markette harcanır). Alışveriş seviyeyi düşürmez.
- Tüm kazanımlar sunucuda, **append-only defter** (`xp_events`, `credit_ledger`) ve `idempotency_key` ile. İstemci hesap yapmaz.
- Kaynaklar (günlük limitli): bölüm izleme (≥ %80 tamamlama, bölüm başına bir kez), gönderi, yorum, inceleme, streak, davet, görevler. Seviye eğrisi: `xpForLevel(n) = round(100 * n^1.5)`; sayılar yapılandırma dosyasından değişir.
- **Görev motoru:** kural tabanlı (JSON), onboarding zinciri ("ilk mesajını at", "3 kişiyi takip et"), günlük/haftalık/sezonluk.
- **Market:** avatar çerçeveleri, GIF avatar/banner hakkı, animasyonlu isim efektleri, özel etiketler, profil temaları/gradientleri, sohbet temaları, tepki paketleri. Stok/sınırlı sürüm desteği.
- **Rozetler ve başarımlar:** koşul motoru, nadirlik seviyeleri.
- **Arkadaş davet:** kişisel davet kodu/bağlantısı; davet eden ve edilen için özel rozet + ekstra XP/Kredi; suistimal kontrolü (aynı cihaz/IP, e-posta doğrulama şartı).
- **Kabul:** aynı olay iki kez XP vermez (test); günlük limitler çalışır; satın alma işlemi atomik.

### M10 — Profil özelleştirme
- Profil rengi: düz veya gradient (yönlü, iki-üç durak). GIF avatar, GIF banner, avatar çerçevesi, özel etiketler, hakkında/biyografi, vitrin (sabitlenmiş anime/liste/rozetler), sosyal bağlantılar, isim efekti, profil müziği **yok** (kapsam dışı).
- Önizleme canlı; satın alınmamış öğe kilitli görünür.
- **Kabul:** GIF'ler yüklemede işlenir (boyut/süre sınırı, WebP animasyon), yalnızca görünürken oynar; profil sayfası LCP bütçesini bozmaz.

### M11 — Bildirimler
- Tür: takip/istek, yanıt, bahsetme, beğeni (toplulaştırılmış), yeni bölüm, görev/rozet, sistem, moderasyon. Kullanıcı türe göre açıp kapatır.
- Web Push (PWA; iOS'ta ana ekrana eklenmiş uygulamada) + uygulama içi realtime.
- **Kabul:** toplulaştırma ("A ve 5 kişi beğendi"); okundu durumu çoklu cihazda senkron.

### M12 — Yayın takvimi
- AniList `airingSchedule` verisi; haftalık görünüm, saat dilimine göre yerelleştirme, "takip ettiklerim" filtresi, yayın öncesi hatırlatma bildirimi. Yaş kısıtı filtresi uygulanır.

### M13 — Birlikte izleme
- Oda: **host/co-host** yetkileri, davet bağlantısı, oda sohbeti, katılımcı listesi.
- Senkron protokolü: `play/pause/seek` olayları sunucu zaman damgasıyla Durable Object üzerinden dağıtılır; istemci sapması > 300 ms ise yumuşak düzeltme, > 2 sn ise sert seek. Biri durdurursa herkes durur (yetki ayarına göre).
- `PlayerAdapter` üzerinden çalışır, kaynaktan bağımsızdır.
- **Kabul:** iki istemcili e2e testi (durdur/oynat/seek/geç katılma); bağlantı kopup dönünce durum düzelir.

### M14 — Ayarlar ve MAL bağlama
- Bölümler: Hesap, Gizlilik (gizli hesap, kim takip/DM/etiketleyebilir, çevrimiçi durumu, son görülme, okundu bilgisi, engellenenler), Oynatıcı (otomatik intro atlama, otomatik sonraki bölüm, varsayılan altyazı/kalite, oynatma hızı), Bildirimler, Görünüm (açık/koyu/sistem/AMOLED, vurgu rengi, yazı boyutu, hareket azaltma), Dil/Bölge, İçerik (18+ tercihi — yalnızca yetişkinler için), Güvenlik (2FA, passkey, oturumlar), Veri (dışa aktar, hesap silme), Bağlantılı hesaplar.
- **MyAnimeList bağlama:** OAuth ile; içe aktarma (liste/puan) ve isteğe bağlı iki yönlü eşitleme. İçe aktarma çakışma çözümü kullanıcıya sorulur.
- **Kabul:** her ayar anında kaydolur, sunucuda doğrulanır, cihazlar arası senkron; ayar sayfası e2e + a11y testli.

### M15 — Aylık Wrapped
- Her ayın 1'inde zamanlanmış iş: izlenen bölüm/saat, en çok izlenen tür, en aktif gün, streak, top 3 anime, kazanılan XP.
- Paylaşılabilir 9:16 kart `next/og` ile üretilir; bildirim gelir; gizlilik ayarı "Wrapped'ımı herkese açık yap".

### M16 — Moderasyon ve yönetim paneli
- **İzin tabanlı RBAC**: roller (Kurucu/Admin, Moderatör, Editör, Blog Yazarı, özel roller) izin gruplarından oluşur; panelden yeni rol tanımlanır. İzinler örneği: `reports.review`, `content.remove`, `users.mute`, `users.ban`, `blog.publish`, `catalog.edit`, `releases.publish`, `flags.edit`, `xp.configure`, `roles.manage`.
- Modüller: rapor kuyruğu (önceliklendirme, atama), otomatik filtre kuralları (kelime/link/spam, oran sınırı ayarları), ceza kademesi (uyarı → susturma → geçici ban → kalıcı ban) ve itiraz akışı, kullanıcı geçmişi, **silinemez denetim günlüğü**, DMCA talep kuyruğu, feature flag, duyurular, XP/görev/market yönetimi, blog editörü, sürüm yönetimi.
- Personel için 2FA zorunlu; oturum ve IP kaydı. Rol değişiklikleri denetim günlüğüne yazılır.
- **Kabul:** her uç nokta izin kontrolü test edilir (yetkisiz erişim reddi); günlük kayıtları değiştirilemez.

### M17 — Güncelleme sistemi
- İki katman: **build kimliği** (git SHA/Vercel deployment id) ve DB'deki **sürüm kaydı** (semver, kanal: `alpha`/`beta`/`stable`, notlar, yayın zamanı). Admin panelde "yayınla" denince sürüm otomatik artar (patch/minor/major seçilir), sürüm notları Sürüm Notları sayfasında görünür.
- `/api/version` (önbelleksiz) uç noktası; istemci uygulama odaklanınca ve 5 dakikada bir kontrol eder, ayrıca realtime kanaldan itilir. **Giriş yapmamış ziyaretçiler dahil** herkes için çalışır.
- Service worker yeni sürümü **bekletir**. "Güncelleme geldi" sheet'inde **Güncelle** → `skipWaiting` + tüm cache'lerin silinmesi + sayfa yenileme. Eski chunk/asset hatası yakalanınca aynı ekran otomatik gösterilir (Vercel Skew Protection ile birlikte).
- CI, her dağıtımda taslak sürüm kaydı oluşturur; admin yayınlayana kadar kullanıcıya bildirim gitmez.
- **Kabul:** e2e testi — eski sürümü açık tutan istemci yeni sürümü algılar, güncelleyince yeni içerik ve boş cache ile açılır.

### M18 — Yaş kapısı
- Kayıtta doğum tarihi zorunlu. **13 yaş altı kayıt engellenir.** 18 yaş altı hesaplarda 18+ içerik **tamamen erişilemez**: katalog sorguları, arama, öneriler, takvim, Wrapped, sitemap, doğrudan URL (403 sayfası), 18+ işaretli gönderiler. Filtre **sunucu sorgu katmanında** tek bir `contentPolicy` fonksiyonuyla uygulanır (CSS ile gizleme yetmez).
- Yetişkinler için 18+ içerik varsayılan **kapalı**; Ayarlar'dan bilinçli olarak açılır.
- Doğum tarihi kullanıcı tarafından sonradan değiştirilemez (destek akışıyla).
- Önerilen varsayılan (18 yaş altı): hesap gizli başlar, DM yalnızca karşılıklı takipleşilenlerden gelir.
- **Kabul:** 18 yaş altı kullanıcıyla tüm uç noktalarda 18+ içerik sızmadığını doğrulayan otomatik testler.

### M19 — Yasal sayfalar ve sistemler
- Gizlilik Politikası, Kullanım Şartları, Çerez/Tercihler, Topluluk Kuralları, **DMCA / Telif Hakkı İçerik Kaldırma Talebi** (form + talep kuyruğu + karşı bildirim akışı), Hata Bildir (ekran görüntüsü + otomatik sürüm/cihaz bilgisi), İletişim, Hesap ve veri silme/dışa aktarma. Metinler hukuki incelemeden geçmeden yayınlanmaz.

### M20 — SEO ve sosyal kartlar
- Anime/profil/liste/gönderi sayfalarında benzersiz `title`, `description`, canonical, Open Graph, Twitter Card, JSON-LD (`TVSeries`, `Person`, `BreadcrumbList`), dinamik OG görselleri (`next/og`), `sitemap.xml` (yaş kısıtlı içerik hariç), `robots.txt`, çok dilli `hreflang` altyapısı.
- Gizli hesap ve 18+ sayfaları `noindex`.
- **Kabul:** sosyal medya kart doğrulayıcıları ve Lighthouse SEO 100.

---

## 7. Veri modeli taslağı (Faz başına detaylandırılır)

`users, profiles, sessions, passkeys, oauth_accounts, follows, follow_requests, blocks, mutes` ·
`anime, anime_titles, studios, genres, episodes, anime_sync_state, airing_schedule` ·
`library_entries, ratings, comments, lists, list_items, watch_progress` ·
`posts, post_media, reactions, reposts, bookmarks, hashtags, polls, poll_votes` ·
`conversations, conversation_members, messages (yalnızca şifreli metin), devices, prekeys` ·
`notifications, push_subscriptions` ·
`xp_events, credit_ledger, quests, user_quests, badges, user_badges, market_items, purchases, invites` ·
`reports, moderation_actions, audit_log, roles, permissions, role_permissions, user_roles` ·
`releases, feature_flags, dmca_requests, bug_reports, wrapped_monthly, user_settings`

Kurallar: her tabloda `created_at`/`updated_at`; kritik silmeler soft-delete; dış kimlikler `external_ids`; indeksler sorgu planıyla doğrulanır; her migration ileri/geri çalışır.

## 8. Güvenlik ve gizlilik

- Tüm giriş Zod ile doğrulanır; çıkış kaçışlanır (XSS), CSP + güvenli başlıklar, CSRF koruması, SSRF korumalı medya işleme.
- Oran sınırı (Redis) her yazma uç noktasında; kayıt/giriş/şifre sıfırlamada sıkı.
- Yetki kontrolü tek katmanda (`policy`), UI gizlemesine güvenilmez. Her sorgu yaş kısıtı ve gizlilik politikasından geçer.
- Sırlar yalnızca ortam değişkenlerinde; repoda asla. Bağımlılıklar için otomatik güvenlik taraması.
- Yükleme güvenliği: MIME/boyut doğrulama, yeniden kodlama, EXIF temizleme.
- KVKK/GDPR: veri envanteri, dışa aktarma, silme, açık rıza kayıtları. Loglarda PII yok.

## 9. Performans uygulaması

- RSC ile sunucuda render; istemci bileşenleri minimumda. Route bazlı kod bölme; ağır bileşenler (oynatıcı, editör) dinamik import.
- Görseller AVIF/WebP + blurhash, doğru `sizes`. Fontlar self-host, alt küme, `font-display: swap`.
- Liste ekranları sanal liste; optimistic UI (beğeni, mesaj, kaydet); skeleton yükleme durumları.
- Performans bütçesi CI'da denetlenir (Lighthouse CI + bundle boyutu eşiği); eşik aşılırsa build kırılır.

## 10. UX ve tasarım sistemi

- Design token'lar (renk, tipografi, boşluk, gölge, hareket süreleri) tek kaynak; açık/koyu/AMOLED/vurgu rengi bu token'lardan türer.
- Bileşen kütüphanesi `packages/ui`; her bileşen için durumlar (varsayılan/hover/focus/disabled/yükleniyor/hata/boş) tanımlı.
- Hareket: kısa (150–250 ms), anlam taşıyan; sayfa geçişleri View Transitions; `prefers-reduced-motion`'da devre dışı.
- Boş, hata ve çevrimdışı durumları özenle tasarlanır (yazıya dökülmüş mikro metinler, Türkçe öncelikli, çok dilli altyapı).
- Tasarım hedefi: diğer sitelerden ayıran fark **akıcılık, netlik ve uygulama hissi**; süs için performans feda edilmez.

## 11. Test stratejisi

- Birim (Vitest): iş kuralları, XP/seviye hesabı, politika fonksiyonları.
- Entegrasyon: DB ile gerçek sorgular (test veritabanı), izin ve yaş kısıtı matrisi.
- E2E (Playwright): kayıt/giriş, feed, DM, gizli hesap, ayarlar, güncelleme sistemi, birlikte izleme (iki istemci). Mobil viewport'ları (iOS Safari + Android Chrome) zorunlu.
- Erişilebilirlik: axe-core her ana sayfada CI'da.
- Realtime: yük ve yeniden bağlanma testleri.

## 12. CI/CD ve sürümleme

- Dallar: `main` (prod, korumalı), özellik dalları → PR → Vercel Preview + CI. Merge için tüm kontroller yeşil + inceleme.
- Veritabanı migration'ları PR'da gözden geçirilir; prod'a ayrı, kontrollü adımla uygulanır (önce yedek/branch DB).
- Feature flag ile kademeli açılış; hata izleme (Sentry) sürüm etiketleriyle; geri alma (rollback) prosedürü README'de.
- Ortamlar: `development`, `preview`, `production`; her ortamın ortam değişkenleri şablon dosyada belgelenir.

## 13. Yasal ve uyumluluk

Bölüm M19 ve M18 geçerlidir. Yasal metinler avukat incelemesinden geçmeden yayına alınmaz. Çerez ve analitik için açık rıza akışı kurulur. Kullanıcı içeriği için Topluluk Kuralları ve bildirim-kaldırma süreci baştan işletilir.

## 14. Kesinlikle yapılmayacaklar

- Pinch-zoom'u kapatmak; 16 px altı input.
- İstemcide XP/yetki/yaş kısıtı hesabı.
- Düz metin DM saklamak; kendi kriptonu yazmak.
- Auth token'ı `localStorage`'a koymak.
- Ücretli servis eklemek ya da ücretsiz limiti belirsiz bırakmak.
- Prod'a doğrudan push; testsiz merge.
- Bu dokümanda olmayan kapsam eklemek.
- **Video kaynağı kararı verilmeden herhangi bir video toplama/bot/ingest kodu yazmak.**

## 15. Video kaynakları (son faz — ayrıca konuşulacak)

Video ekleme konusu **site tamamlandıktan sonra**, ayrı bir görüşmede ele alınacaktır. O zamana kadar:
- `PlayerAdapter` ve `VideoProvider` arayüzleri, admin panelindeki kaynak yönetimi ve DMCA gizleme akışı hazır olur.
- Yalnızca resmi YouTube embed'leri (trailer/resmi içerik) çalışır.
- Bölüm sayfalarında kaynak yoksa "Bu bölüm henüz sitemizde yok" durumu gösterilir.
- Faz 9'da eklenecek her kaynak, kullanım hakkını gösteren `licenseProof` ile kaydedilir.

## 16. Yol haritası

| Faz | Kapsam | Çıkış kriteri |
|---|---|---|
| **0 — Temel** | Monorepo, CI/CD, Vercel projeleri, env şablonu, design token'lar, kabuk (navbar/alt bar/mega menü), PWA temeli, güncelleme sistemi iskeleti, ADR şablonu | Boş kabuk prod'da; Lighthouse mobile ≥ 95; CI yeşil |
| **1 — Kimlik** | M1, M18, asgari M19 | Kayıt/giriş/passkey e2e; yaş kapısı testleri |
| **2 — Katalog** | M2, M12, arama, ana sayfa | Senkron çalışıyor; anime sayfaları ISR ile; takvim doğru |
| **3 — Kütüphane** | M4, M3 (oynatıcı arayüzü + trailer), izleme ilerlemesi | Puan/yorum/liste/ilerleme çoklu cihazda tutarlı |
| **4 — Sosyal** | M6, M5, M10 (temel), M11 | Gizli hesap sızıntı testleri; feed akıcı |
| **5 — Realtime ve DM** | M8, M7 (1:1 E2EE) | DB'de düz metin yok; < 300 ms teslim |
| **6 — Oyunlaştırma** | M9, M10 (tam), M15, M14 (tam, MAL) | XP idempotency; market atomik; Wrapped kartı |
| **7 — Yönetim ve gruplar** | M16, M17 (tam), M13, grup E2EE, M19 (tam DMCA) | Rol matrisi testli; güncelleme e2e; iki istemcili senkron |
| **8 — Sertleştirme** | Güvenlik incelemesi, yük testi, a11y denetimi, SEO, beta | Kritik bulgu 0; bütçeler yeşil |
| **9 — Video kaynakları** | Bölüm 15 uyarınca ayrıca konuşulur | — |

## 17. Açık kararlar (ilgili faz başlamadan ADR ile kapatılır)

1. E2EE kütüphanesi (denetlenmiş Signal/Olm uygulaması, tarayıcı WASM desteği) — Faz 5 öncesi.
2. Grup E2EE yaklaşımı (MLS / sender-keys) — Faz 7 öncesi.
3. Auth kütüphanesi son doğrulaması (Better Auth güncel durum) — Faz 1 öncesi.
4. E-posta sağlayıcısı ve ücretsiz limit — Faz 1 öncesi.
5. AniList kullanım şartları (ticari kullanım) — Faz 2 öncesi.
6. Seviye eğrisi ve XP/Kredi sayıları — Faz 6'da oynanabilir tasarım denemesiyle.
7. Yasal metinlerin avukat incelemesi — Faz 8 öncesi.
8. Video kaynakları — Faz 9, ayrı görüşme.

**Başla:** Faz 0 planını (klasör yapısı, CI adımları, token taslağı, kabuk bileşenleri) yaz ve onayıma sun.
