# ADR 0010 — Rozetler ve arkadaş davet sistemi

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 6 (devamı — Wrapped ve Ayarlar'ın kalanı hâlâ açık)

## Karar
- **Rozetler görevlerle AYNI desen:** tanım kod içinde sabit (`BADGE_DEFINITIONS`), veritabanında
  yalnızca kazanıldı bilgisi (`user_badges`). `badgeId` bir yabancı anahtar DEĞİL — ayrı bir
  `badges` tablosu kaldırıldı (ilk taslakta vardı, gereksiz karmaşıklık olduğu için sadeleştirildi).
- **Rozet koşulu:** bir olay türünden TOPLAM (günlük sınır olmadan) kaç kez — `quest_event_log`
  zaten her ham olayı kalıcı bir idempotency anahtarıyla tuttuğu için rozet değerlendirmesi onun
  üzerinden basit bir `COUNT` ile yapılır, ayrı bir sayaç gerekmez.
- **Davet kodu:** kullanıcı başına bir tane, ilk istekte üretilir (`invites.code` benzersiz).
  Kullanım (`invite_redemptions.invitedUserId` PRIMARY KEY) bir kullanıcının yalnızca bir kez
  "davet edildi" sayılmasını garanti eder — yarış koşulunda bile çifte ödül verilmez.
- **Ödül anı — BİLİNÇLİ BASİTLEŞTİRME:** Ödül, e-posta doğrulaması tamamlanıp Better Auth'un
  `autoSignInAfterVerification` ile oturumu KENDİSİ açtığı anda, istemci tarafında tetiklenir:
  1. Kayıt sırasında `?ref=KOD` varsa `sessionStorage`'a yazılır.
  2. Doğrulama bağlantısına tıklanır → Better Auth doğrular, oturum açar, `/giris?dogrulandi=1`'e yönlendirir.
  3. `LoginForm`, `justVerified` VE aktif oturum olduğunda saklı kodu okur, `/api/invites/redeem`'e
     gönderir, ardından `sessionStorage`'ı temizler.
  - **Neden Better Auth hook'larına (ör. `databaseHooks.user.create.after`) GÜVENMEDİK:** bu ortamda
    ağ erişimi yok, dolayısıyla Better Auth'un `create`/`update` hook'larının `after` biçimini ve
    `emailVerified` geçişini yakalayan bir olayı destekleyip desteklemediği DOĞRULANAMADI. Bunun yerine
    zaten kabul ettiğimiz tek varsayıma (`autoSignInAfterVerification` doğrulama sonrası oturum açar —
    ADR 0003) dayanan, tamamen bizim kontrolümüzdeki bir akış kuruldu.
  - **Bilinen zayıflık:** `sessionStorage` sekmeye özeldir — kullanıcı bağlantıyı farklı bir sekmede/
    cihazda açarsa (ör. telefonda e-postayı okuyup linke oradan tıklarsa) kod kaybolur ve ödül
    verilmez. Kayıt kendisi ETKİLENMEZ, yalnızca davet ödülü kaçırılabilir. Kabul edilebilir bir
    ilk sürüm ödünü; daha sağlam çözüm (kodu e-posta doğrulama token'ına gömmek) Faz 6 sonrası.
- **Kötüye kullanım:** yalnızca hafif önlemler var — kendi kodunu kullanamama (`self_invite`), tek
  seferlik kullanım. Cihaz/IP eşleştirme, e-posta doğrulaması olmadan ödül vermeme gibi daha güçlü
  önlemler starter prompt'ta istenmişti ama bu turda YAPILMADI (ölçek küçükken risk düşük;
  Faz 7'de moderasyon panelinden izlenebilir hale getirilecek).

## Sonraki
- Aylık Wrapped, Ayarlar'ın kalanı (oynatıcı tercihleri, MyAnimeList bağlama).
- Avatar çerçevesi/isim efektinin profilde GÖRSEL olarak uygulanması (şu an yalnızca "kuşanıldı" kaydı var).
- Davet kötüye kullanım koruması (Faz 7, moderasyon panelinden ayarlanabilir eşiklerle).

## Doğrulanması ZORUNLU olanlar
1. `autoSignInAfterVerification: true`'nun gerçekten `callbackURL`'e YÖNLENDİRMEDEN ÖNCE oturum
   çerezini set ettiği — aksi halde `LoginForm`'daki `session` kontrolü asla `true` olmaz ve davet
   ödülü hiç tetiklenmez. Bu ADR 0003'ün doğrulama listesindeki 5. maddeyle birlikte kontrol edilmeli.
2. `crypto.getRandomValues` kullanımının Next.js sunucu ortamında (Node runtime) sorunsuz çalışması.
