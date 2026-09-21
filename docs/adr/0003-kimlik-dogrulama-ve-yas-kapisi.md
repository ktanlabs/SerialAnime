# ADR 0003 — Kimlik doğrulama ve yaş kapısı

- Durum: kabul edildi (uygulama doğrulanmadı, aşağıdaki kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 1

## Bağlam
Kayıt/giriş, sızdırılmış şifre kontrolü, e-posta doğrulama ve **18 yaş altına 18+ içeriği tamamen kapatan**
bir yaş kapısı gerekiyor (starter prompt M1, M18). Kendi auth kodumuzu yazmıyoruz.

## Karar
- **Better Auth** + Drizzle (Postgres/Neon). Eklentiler: `username`, `haveIBeenPwned`, `nextCookies`.
- Şifre: en az 10, en fazla 128 karakter; bileşim kuralı yok (uzunluk > karmaşıklık). İstemcide canlı
  güç göstergesi ve HIBP k-anonymity kontrolü, **sunucuda** `haveIBeenPwned` eklentisi ile zorlama.
- E-posta doğrulaması zorunlu (`requireEmailVerification`). Gönderim: Resend REST API; yerelde konsola yazılır.
- **Yaş kapısı**:
  - Kayıtta doğum tarihi zorunlu; **sunucuda** `databaseHooks.user.create.before` ile yeniden doğrulanır, 13 yaş altı reddedilir.
  - Yalnızca doğum tarihi saklanır; yaş aralığı her okumada hesaplanır (yaşlanma otomatik yansır).
  - `databaseHooks.user.update.before` doğum tarihi değişikliğini reddeder (atlatma yolu kapalı).
  - Tek karar noktası `canViewAdultContent` / `contentFilterFor` (`packages/shared/src/content-policy.ts`):
    yalnızca 18+ **ve** ayarı bilinçli açmış kullanıcı görür; anonim ve yaşı bilinmeyen görmez.
  - 18+ tercihi ayrı sunucu uç noktasından değişir (`/api/settings/adult-content`); istemci alanı `input: false`.
- Kabuk: giriş/kayıt/şifre ekranları çubuksuz tam ekran.

## Sonuçlar / açık iş
- Passkey, Google/Discord girişi, görünmez Turnstile ve Redis tabanlı oran sınırı **Faz 1'in kalanı**.
- Sunucuda yerel şifre kuralları (yaygın şifre, kimlik içerme) henüz zorlanmıyor; şu an yalnızca uzunluk + HIBP
  sunucuda, kalanı istemcide. Better Auth `hooks.before` ile sunucuya taşınacak.
- Yanlış girilen doğum tarihi yalnızca destek akışıyla düzeltilebilir (henüz yok).

## Doğrulanması ZORUNLU olanlar (ilk `pnpm install` sonrası, güncel Better Auth dokümanıyla)
1. `better-auth/adapters/drizzle` içe aktarma yolu ve `drizzleAdapter(db, { provider: "pg", schema })` imzası.
2. `pnpm auth:generate` çıktısı ile `packages/db/src/schema/auth.ts` karşılaştırılır; farklar giderilmeden migration üretilmez.
   (Şema dosyası elle yazıldı; CLI çıktısı kaynak doğruluktur.)
3. `username` eklentisinde `usernameValidator` seçeneği ve `authClient.isUsernameAvailable`.
4. `databaseHooks.user.create.before` / `update.before` imzaları ve dönüş biçimi (`{ data }`).
5. `authClient.requestPasswordReset` / `resetPassword` yöntem adları (eski sürümlerde `forgetPassword`).
6. `haveIBeenPwned` eklentisinin `better-auth/plugins` altında dışa aktarılması.
7. `inferAdditionalFields` ile `signUp.email` gövdesinde `birthDate` ve `username` tip kabulü.
8. Neon `Pool` (`drizzle-orm/neon-serverless`) ile Node çalışma zamanında WebSocket gereksinimi.
9. CSP eklendiğinde `connect-src` için `https://api.pwnedpasswords.com` izni.
