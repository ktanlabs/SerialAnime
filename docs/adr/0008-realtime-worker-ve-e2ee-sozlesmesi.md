# ADR 0008 — Realtime Worker (presence) ve E2EE sözleşmesi

- Durum: kabul edildi (Worker hiç dağıtılmadı/çalıştırılmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 5 (kısmi — presence hazır, DM kasıtlı olarak kapalı)

## Karar

### Realtime altyapı
- `apps/realtime`: ayrı bir Cloudflare Worker, iki Durable Object:
  - **`UserHub`** (isim: userId): kullanıcının açık sekmelerinden gelen bağlantıları Hibernation
    API ile tutar; `GET /status` ile "çevrimiçi mi" sorgulanır.
  - **`ChatRoom`** (isim: konuşma/oda kimliği): SAF bir yayıncı-abone rölesidir, mesaj İÇERİĞİNİ
    saklamaz. Kalıcılık her zaman Postgres'te (Next.js API'si) kalır; Worker yalnızca o an bağlı
    olanlara anlık iletim yapar. Next.js, mesaj Postgres'e yazıldıktan SONRA `POST /rooms/:id/broadcast`
    ile (paylaşılan sırla korumalı) Worker'a haber verir.
- **Bağlantı güvenliği:** Next.js, HMAC-SHA256 imzalı, 120 saniye ömürlü bir token üretir
  (`lib/realtime/token.ts`); Worker aynı sırla doğrular (`apps/realtime/src/token.ts`). Worker
  kullanıcı kimliğini asla kendisi üretmez, yalnızca Next.js'in imzaladığına güvenir.
- **Presence okuma:** Next.js sunucu tarafında `getPresence(userId)` Worker'a HTTP ile sorar.
  `REALTIME_BASE_URL` tanımlı değilse ya da istek başarısız olursa **sessizce `null` döner** — kırık
  bir gösterge yerine yeşil nokta hiç gösterilmez. Kullanıcı, Ayarlar'dan (`showOnlineStatus`)
  göstergeyi tamamen kapatabilir.
- **Neden ücretsiz kalıyor:** Hibernation API sayesinde boşta bağlantı süre ücreti üretmez; free
  planda günlük istek limiti aşılırsa istekler hata verir (sürpriz fatura yok). Ayrıntı: ADR 0001.

### E2EE sözleşmesi (DM henüz AÇILMADI)
- `lib/e2ee/types.ts`: `E2eeAdapter`/`E2eeSession` arayüzü — **kripto matematiği içermez**, yalnızca
  denetlenmiş bir kütüphanenin (Signal protokolü: X3DH + Double Ratchet) nereye bağlanacağını tanımlar.
  `lib/player/types.ts` ile birebir aynı desen: sözleşme hazır, `lib/e2ee/registry.ts`'teki
  `activeE2eeAdapter` **bilerek `null`**.
- **`/mesajlar` sayfası bu yüzden mesajlaşmayı açmıyor.** Şifrelenmemiş mesajlaşmayı geçici çözüm
  olarak sunmuyoruz — bu, projenin baştan beri taahhüt ettiği "DM'ler uçtan uca şifreli olmalı"
  ilkesiyle çelişirdi (bkz. starter prompt M7, ADR 0003).
- **Anahtar yönetimi şeması yazıldı** (`devices`, `one_time_prekeys`, `conversations`,
  `conversation_members`, `messages`): bunlar yalnızca herkese açık anahtar ve şifreli metin (opak
  blob) saklar, kripto işlemi içermez — bu yüzden şimdiden güvenle yazılabilirdi. `messages.ciphertext`
  dışında hiçbir sütun düz metin taşımaz ve taşımayacak.

## Sonraki adım (Faz 5'in kalanı)
1. Denetlenmiş bir Signal protokolü kütüphanesi seçilip `E2eeAdapter`'a bağlanacak (ADR ile ayrıca kayıtlanacak).
2. `/api/realtime/token` içindeki `scope=chat` kısıtı kaldırılacak (oda üyeliği doğrulanınca).
3. Mesaj gönderme/alma API'leri, `ChatRoom` broadcast tetiklemesi, okundu bilgisi (`lastReadSeq`).
4. Mesaj isteği kutusu (`canSendDirectMessage` zaten hazır — ADR 0007) ve DM arayüzü.
5. `apps/realtime`'ın gerçek bir Cloudflare hesabına dağıtılıp uçtan uca denenmesi.

## Doğrulanması ZORUNLU olanlar (bu ortamda ağ erişimi ve wrangler CLI yok — HİÇBİRİ ÇALIŞTIRILMADI)
1. Hibernation API'nin güncel biçimi: `state.acceptWebSocket`, `state.getWebSockets()`,
   `ws.serializeAttachment`/`deserializeAttachment`, `new Response(null, { status: 101, webSocket })`.
2. `wrangler.toml` biçimi (`durable_objects.bindings`, `migrations.new_sqlite_classes`, `[vars]`) — Cloudflare
   sürüm notlarına göre değişebilir.
3. `@cloudflare/workers-types` kurulunca `crypto.subtle.verify`/`sign` imzalarının `token.ts` ile uyuşması
   (bu ortamda paket kurulu olmadığı için `Uint8Array`/`BufferSource` tip uyarısı gözlendi, muhtemelen paket
   kurulunca çözülür).
4. Next.js tarafında `Buffer.from(...).toString("base64url")` (Node runtime) — `route.ts` Edge runtime'a
   alınırsa `Buffer` yerine Web API tabanlı bir base64url kodlayıcıya geçilmeli.
5. `pnpm-workspace.yaml` zaten `apps/*`'ı kapsıyor; `apps/realtime` için ayrı bir Vercel projesi AÇILMAYACAK
   (Cloudflare'a `wrangler deploy` ile dağıtılır) — CI'a bunu netleştiren bir adım Faz 5 sonunda eklenecek.
