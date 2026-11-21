# El ile test kontrol listesi

Her madde bir senaryodur; mobilde (dar ekran) ve masaüstünde dene. Hata bulursan ekran görüntüsü + Vercel log'u (`Functions`/`Logs`) ile bildir.

## Hesap
- [ ] Kayıt: 13 yaşından küçük doğum tarihi reddedilir; zayıf/sızdırılmış şifre reddedilir; doğrulama e-postası gelir; doğrulamadan giriş yapılamaz.
- [ ] Giriş/çıkış; şifre sıfırlama e-postası ve yeni şifre.
- [ ] Google ile ilk giriş: `/hesabi-tamamla` açılır; tamamlanana kadar site kimliksiz davranır (yorum/gönderi/kütüphane çalışmaz); 13 yaşından küçük doğum tarihi → hesap silinir; geçerli tarih + kullanıcı adı → ana sayfa, giriş tamam. Aynı e-postayla var olan hesapla Google girişi hesabı bağlar.
- [ ] Geçiş anahtarı: Ayarlar → Geçiş anahtarları → Ekle; çıkış yap → giriş sayfasında "Geçiş anahtarıyla giriş yap"; Sil çalışır. (Ekleme hata verirse Vercel log'unu gönder.)
- [ ] Ayarlar → Şifre: yanlış mevcut şifre hatası; başarıda diğer oturumlar kapanır.
- [ ] Ayarlar → E-posta: onay mevcut adrese, doğrulama yeni adrese gelir; doğrulayınca adres değişir.
- [ ] Ayarlar → Oturumlar: ikinci cihazda giriş yap, listede görünür; "Kapat" o cihazı düşürür.
- [ ] 18+ içerik: yetişkin olmayan hesapta 18+ anime listelenmez/aranmaz/açılmaz.

## Katalog ve kütüphane
- [ ] Ana sayfa raflar dolu (cron/senkron sonrası); `/anime` süzgeçleri (tür, sezon, yıl, biçim, sıralama) ve sayfalama.
- [ ] Arama (canlı) ve `/takvim`.
- [ ] Anime sayfası: kütüphaneye ekle, puan ver, bölüm ilerlemesi; özel liste oluştur, aramayla anime ekle, yukarı/aşağı ve sürükle-bırak sırala.
- [ ] MAL: bağla → "Listemi içe aktar" (eklenen/zaten var/bulunamadı özeti); 10 dk içinde tekrar → uyarı.

## Topluluk
- [ ] Gönderi paylaş, düzenle ("düzenlendi"), sil; beğen, yeniden paylaş, yanıtla; @bahsetme bildirimi.
- [ ] Yorum yaz, düzenle, beğen, yanıtla, sil; spoiler kutusu.
- [ ] Takip / gizli hesap istekleri; bildirimler (okundu).
- [ ] Rapor et (gönderi/yorum) → moderasyon kuyruğunda görünür.

## Mesajlaşma (uçtan uca şifreli)
- [ ] İki farklı hesapla (iki tarayıcı/profil) `/mesajlar` sayfasını aç → her biri cihazını kaydeder (Ayarlar → Şifreli mesaj cihazları).
- [ ] Profilden "Mesaj gönder" / `/mesajlar/yeni`: karşılıklı takipte doğrudan açılır; takip yoksa mesaj isteği olur (alıcıda "İstekler"); gizli hesapta istek.
- [ ] Mesaj gönder/al (≈4 sn): iki taraf da okur; gönderenin diğer cihazı da okur. Veritabanında (`messages.ciphertext`) düz metin YOK.
- [ ] Güvenlik kodu iki tarafta AYNI görünür.
- [ ] İstek: kabul et / reddet; bekleyen istekte 4. mesaj reddedilir; engellenen kullanıcıya yazılamaz.
- [ ] 18 yaş altı ↔ yetişkin hesap arası konuşma başlatılamaz (mesaj gösterilir).
- [ ] Cihaz kaldırma: kaldırılan cihaz sonraki mesajları çözemez; yeni cihaz eski mesajlarda "bu cihazda çözülemedi" gösterir.
- [ ] Özellik bayrağı "Mesajlaşma" kapalıyken gönderim "geçici olarak kapalı" der.

## Oynatıcı
- [ ] Kaynak yokken bölüm sayfası "henüz yok" der.
- [ ] Yönetimden (belgeli) MP4 kaynak ekle → oynatıcı: oynat/duraklat, ±10 sn, hız, altyazı (.vtt), intro atla, tam ekran, klavye, kaldığın yerden devam.
- [ ] HLS kaynak: Safari/iOS yerel; Chrome/Firefox hls.js. Kaynak sunucu CORS'a izin vermeli.
- [ ] Kaynağı kapat → oynatıcı o kaynağı artık göstermez.

## Yönetim
- [ ] Rol ve izinler: Moderatör/Editör/Blog Yazarı yalnızca kendi bölümlerini görür; API'ler izinsiz 403 verir.
- [ ] Yaptırım (uyarı/susturma/yasak) ve denetim günlüğü.
- [ ] DMCA formu → kuyruk → "kabul": eşleşen bölüm/animeler `stream_blocks` tablosuna yazılır, önbellekteki akış silinir ve oynatıcı 451 + "hak sahibinin talebiyle kaldırıldı" gösterir (masaüstü + mobil E2E: `e2e/oynatici.spec.ts`). Eski `video_sources` işaretlemesi tek başına oynatmayı durdurmuyordu.
- [ ] "Engellenen içerikler" listesi engelli bölümleri anime/bölüm/neden ile gösterir; "Engeli kaldır" kaydı siler, liste tazelenir ve oynatma bir sonraki istekte yeniden çözülür (E2E: `e2e/dmca-yonetim.spec.ts`).
- [ ] DMCA kuyruğu sekmeleri (Bekleyen / Kabul edilen / Karşı bildirim); kabul edilmiş talepte "Karşı bildirimi kabul et" o talebin oynatma engellerini kaldırır, o talep yüzünden kapatılan video kaynaklarını yeniden açar ve bölüm yeniden oynar. İşlem denetim günlüğüne yazılır (E2E: `e2e/dmca-yonetim.spec.ts`).
- [ ] Sürüm yayınla → "Yenilikler" ekranı bu cihazda hemen, diğer cihazlarda ≤ 5 dk içinde.
- [ ] Özellik bayrakları: yorumları/gönderileri/kayıtları kapat → ilgili işlem "geçici olarak kapalı" der; geri aç.
- [ ] Duyuru çubuğu: yayınla (~1 dk), kapat (X) → bu cihazda bir daha çıkmaz; "Kapat" ile yayından kaldır.
- [ ] Blog: `/blog/yonetim` → taslak, yayınla, düzenle; `/blog` ve yazı sayfası; Markdown güvenliği (`<script>` düz metin, `javascript:` bağlantı çalışmaz).

## Sistem
- [ ] Vercel build log'unda `[migrate]` satırları; migration'lar uygulandı.
- [ ] Cron: günlük katalog senkronu çalıştı (log `[cron]`).
- [ ] Güvenlik başlıkları (tarayıcı geliştirici araçları → Network): CSP-Report-Only var; Console'da/`[csp]` log'unda ihlal yoksa `CSP_ENFORCE=true`.
- [ ] PWA: ana ekrana ekle; çevrimdışı açılış sayfası.
- [ ] `/sitemap.xml` ve `/robots.txt`; preview dağıtımları `noindex`.
- [ ] Yük testi (isteğe bağlı): `k6 run -e SITE_URL=https://<site> tests/load/k6-smoke.js`.

## Uçtan uca (E2E) otomatik testler
- [ ] Kökten `pnpm test:e2e`: kendi Next.js sunucusunu 3100 portunda başlatır; masaüstü + Pixel 5 projelerinde 44 test koşar.
  - Aynı dizinde çalışan bir `next dev` varsa önce kapatılmalı: Next 16 ikinci bir dev sunucusuna izin vermez.
  - İlk kurulum: `pnpm exec playwright install chromium`; tarayıcı sistem kütüphaneleri için `playwright install-deps chromium` (root gerekir).
- [ ] Kapsam: misafir profilde giriş çağrısı, hatalı/doğru giriş, 320 px taşma, oturumlu sayfalar (`/profil`, `/bildirimler`, `/mesajlar`, `/listelerim`, `/ayarlar`), oturum API'si ve toplulukta gönderi oluştur → sayfa yenilemesinden sonra kalıcılık → beğeni → silme.
- [ ] Test kullanıcısı `apps/web/scripts/e2e-seed.mts` ile yazılır (varsayılan: `e2e@serialanime.test`); `NODE_ENV=production` iken betik çalışmayı reddeder. Adres/şifre `E2E_USER_EMAIL`, `E2E_USERNAME`, `E2E_USER_PASSWORD` ile değiştirilir.
- [ ] DMCA yönetim testi verisini `apps/web/scripts/e2e-dmca.mts hazirla|temizle` yazar/siler: test kullanıcısına geçici `moderator` rolü, kabul edilecek bir talep ve elle kaldırılacak bir engel; temizlikte rol de geri alınır. Ayrı bölüm kullanır (bölüm 2), oynatıcı testinin bölümüyle (bölüm 1) çakışmaz.
- [ ] Kayıt akışı e-posta doğrulaması istediği için test kullanıcısı doğrudan veritabanına yazılır; Resend anahtarı gerekmez.
- [ ] Oynatıcı (`e2e/oynatici.spec.ts`): geçici bir `player_stream_cache` kaydıyla gerçek MP4 oynatılır, imzalı medya proxy'sinden geçtiği doğrulanır, ilerleme veritabanına yazılır ve bölüm yeniden açıldığında kaldığı yerden devam eder. Test kaynağı ve ilerleme kaydı test sonunda silinir (`scripts/e2e-player-source.mts`).
- [ ] Oynatıcı menüleri (`e2e/oynatici.spec.ts`): ayarlar menüsü açılır, hız seçimi `aria-pressed` ile doğrulanır, karartmaya dokununca kapanır (masaüstü + mobil).
- [ ] Kontrol çubuğu (`e2e/oynatici.spec.ts`): çubuktaki sarma düğmesi videoyu gerçekten ileri alır (masaüstü + mobil).
- [ ] Anime detayı mobil eylem çubuğu (`e2e/detay.spec.ts`): çubuk sayfa başında gizli, kaydırınca viewport tabanına sabitlenir ve alt gezinmenin üstünde biter. Sayfa geçiş animasyonundaki `transform` kaldırıldığı için regresyon testi sabit konumu doğrular.
- [ ] Arama (`e2e/arama.spec.ts`): Türkçe harf yazılmadan ("singeki" → "Shingeki no Kyojin"), yazım hatasıyla ("shingeky") doğru başlık bulunur; alakasız sorgu sonuç uydurmaz. Arama indeksleri `packages/db/drizzle/0020_search_folded_indexes.sql` ile katlanmış ifade üzerine kurulur.
- [ ] Onboarding (`e2e/onboarding.spec.ts`): tür tercihi olmayan kullanıcı ana sayfadan `/hosgeldin`e yönlenir; seçimler kaydedilir, özet gösterilir ve `GET /api/onboarding/turler` kalıcı olduğunu doğrular. Test kullanıcısının durumu test öncesi sıfırlanır, sonrasında geri yüklenir.
