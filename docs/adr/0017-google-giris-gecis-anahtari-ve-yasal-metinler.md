# ADR 0017 — Google ile giriş, geçiş anahtarı, hesap tamamlama kapısı ve yasal metinler

- Durum: kabul edildi (uygulama doğrulanmadı)
- Tarih: 2026-11-07

## Karar
- **Google ile giriş** yalnızca `GOOGLE_CLIENT_ID/SECRET` tanımlıysa etkindir. Yaş kapısı atlanamaz: Google ile gelen YENİ hesap, doğum tarihi
  yerine bugünün tarihiyle (yaş 0 → 18+ içerik açılmaz) ve `onboardingCompleted = false` ile oluşur. Bu bayrak açıkken hesap platformda KİMLİKSİZ sayılır
  (`sessionUserFromHeaders` null döner → tüm API'ler 401) ve kullanıcı `/hesabi-tamamla`ya yönlendirilir; orada kullanıcı adı + gerçek doğum tarihi +
  şart kabulü alınır. 13 yaşından küçükse hesap SİLİNİR. Doğum tarihi yalnızca bu akışta, bir kez yazılır (Better Auth güncelleme kancası hâlâ engeller).
  Sosyal kayıt yolu sunucu tarafından (`context.path`) belirlenir; istemci taklit edemez.
- **Geçiş anahtarı** (`@better-auth/passkey`): yalnızca mevcut hesaba Ayarlar'dan eklenir ve girişte kullanılır; geçiş anahtarıyla YENİ hesap açılmaz
  (yaş kapısı). rpID, dağıtımın alan adıdır.
- **Yasal metinler** (`lib/legal/documents.ts`): gerçek sistemle birebir uyumlu yazıldı (toplanan veriler, hizmet sağlayıcılar, yaş sınırı 13, 18+ içerik,
  çerez/depolama kullanımı, telif bildirim usulü ve 48 saat). Kimlik/iletişim bilgisi `lib/legal/constants.ts`'dedir. Metinler hukuki danışmanlık
  değildir; yayından önce bir avukata okutulması önerilir.
- **Mesajlaşma:** ayrı karar olarak ADR 0018'de (şifreli, sürüm 1).