# ADR 0015 — CSP (rapor-only), anonim hata bildirimi tavanı, DMCA → kaynak kapatma

- Durum: kabul edildi (uygulama doğrulanmadı)
- Tarih: 2026-11-02
- Faz: 8 (başlangıç) / 7'nin kalanı

## Karar
- **CSP, varsayılan olarak RAPOR-ONLY.** Production'da `Content-Security-Policy-Report-Only` gönderilir; ihlaller
  `/api/csp-report` ile Vercel log'una `[csp] …` satırı olarak yazılır (veritabanı/IP yok). Log temizken Vercel'de
  `CSP_ENFORCE=true` tanımlanıp yeniden dağıtılınca başlık zorlayıcı olur. Gerekçe: politikayı canlıda deneyemeden
  körlemesine zorlamak siteyi bozabilir; önce gözlemlenir.
- **Politika nonce'suz (`'unsafe-inline'`).** Harici betik kaynaklarını, eklentileri, `<base>` ve form hedefi
  değiştirmeyi ve çerçeveye gömülmeyi engeller; satır içi betik enjeksiyonuna (XSS) karşı TAM koruma değildir.
  Nonce'lu sürüm her sayfanın dinamik üretilmesini gerektirir (önbellek/ISR maliyeti) — ayrı bir karar olarak sonra.
  Gömme izni yalnızca `youtube-nocookie.com`; video/altyazı `https:` kaynaklarından yüklenebilir, hls.js için `connect-src https:` ve `worker-src blob:` açıktır (kaynaklar
  yönetim panelinden, lisans belgesiyle eklenir).
- **Anonim hata bildirimi: saatte en fazla 20 (TÜM anonim gönderimler için).** IP saklamadığımız için kişi başı
  sınır yok; bu genel tavan taşkını durdurur, ama tek bir kötüye kullanıcı kısa süre başkalarını engelleyebilir.
  Bu sınır yetersiz kalırsa Turnstile eklenir (ADR 0014'teki açık madde).
- **DMCA `accepted` → eşleşen video kaynakları otomatik kapatılır** (ADR 0014'ün "otomatik değil" kararı bu kapsamda
  güncellendi). Eşleşme: bölüm adresi → bölüm, anime adresi → anime, video adresi → birebir aynı kaynak. Kayıt silinmez,
  nedeni yazılır ve kendiliğinden geri açılmaz. Gönderi/yorum gibi diğer içerikler için eşleme hâlâ moderatörde.
- **Engel tek yönlü değil (2026-11-21).** `stream_blocks` kayıtları `/moderasyon/raporlar` → "Engellenen içerikler"
  listesinde anime/bölüm/neden ile görünür; yönetici tek tek kaldırabilir (`POST
  /api/admin/stream-blocks/[id]/unblock`). Kabul edilmiş bir talebe karşı bildirim girilirse (`counter_noticed`) o
  talebin yazdığı tüm engeller silinir, aynı talep yüzünden kapatılan `video_sources` satırları yeniden açılır ve
  oynatma bir sonraki istekte yeniden çözülür. İki yol da denetim günlüğüne yazılır; karşı bildirim kabulü
  engeli kaldırır ama katalogdan silinmiş animeyi geri getirmez.
