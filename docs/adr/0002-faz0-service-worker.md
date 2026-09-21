# ADR 0002 — Faz 0'da minimal service worker, Serwist sonra

- Durum: kabul edildi (geçici)
- Tarih: 2026-09-20
- Faz: 0

## Bağlam
Starter prompt PWA için Serwist'i öngörüyor. Next.js 16 varsayılan olarak Turbopack kullanıyor ve Serwist'in
Turbopack entegrasyonu ayrı bir paket (`@serwist/turbopack`) ve route handler gerektiriyor. Bu ortamda paketler
kurulup derlenemediği için entegrasyon **doğrulanamadı**.

## Karar
Faz 0'da elle yazılmış, önbellekleme yapmayan minimal bir `public/sw.js` kullanılır:
kayıt, `SKIP_WAITING` ve `CLEAR_CACHES` mesajları. Güncelleme sistemi (Modül 17) service worker'a bağımlı değildir:
`/api/version` karşılaştırması + CacheStorage temizliği + yenileme ile çalışır.

## Sonraki adım
Faz 0 kapanmadan: güncel Serwist dokümanıyla (`@serwist/turbopack`) precache + navigasyon stratejisi kurulur,
offline sayfası eklenir ve bu ADR "yerine geçildi" olarak işaretlenir.

## Sonuçlar
- Şimdilik offline desteği yok, yalnızca yüklenebilirlik (manifest) ve güncelleme akışı var.
- `sw.js` önbelleğe alınmaz (`next.config.ts` başlıkları); aksi halde güncellemeler yayılmaz.
