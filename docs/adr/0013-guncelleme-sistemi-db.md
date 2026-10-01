# ADR 0013 — Güncelleme sisteminin veritabanlı hali

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 7

## Bağlam
Faz 0'daki iskelet, sürümü `package.json` + ortam değişkeninden okuyordu ve istemci karşılaştırmasını
yalnızca `buildId` EŞİTLİĞİYLE yapıyordu (`info.buildId !== CURRENT_BUILD`). Bu YÖNSÜZ bir karşılaştırma:
henüz yayınlanmamış ama zaten dağıtılmış bir önizleme derlemesi de "farklı" sayılıp gereksiz yere
güncelleme ekranı gösterebilirdi; daha kötüsü, iki farklı YAYIN kanalı (ör. bir kullanıcı beta'da,
duyuru stable'da) arasında da anlamsız karşılaştırmalar olabilirdi.

## Karar
- **`releases` tablosu tek doğruluk kaynağı.** Bir kayıt = admin panelinden "yayınla" denen an;
  o andaki ÇALIŞAN derlemenin kimliği VE ZAMANI (`buildId`/`buildTime`) kaydedilir.
- **Karşılaştırma artık YÖNLÜ** (`shouldPromptUpdate`, saf fonksiyon, testli): yalnızca duyurulan
  derleme istemcinin derlemesinden KESİN OLARAK YENİ ise (farklı kimlik VE zaman farkı > 60 sn
  tolerans) ekran çıkar. Bu, iki döngü riskini de kapatır:
  1. "Güncelle" sonrası yenilenen sayfa aynı ya da daha yeni derlemeye düşer → bir daha çıkmaz.
  2. İstemci zaten duyurulandan yeni bir derlemedeyse (ör. yeni dağıtım henüz yayınlanmadı) → çıkmaz.
  Ayrıca istemci tarafında `sessionStorage`'a "bu duyuru için güncelleme DENENDİ" yazılır — güncelleme
  başarısız olsa bile (ör. `/api/version` geçici olarak eski veri dönerse) aynı oturumda ekran tekrar
  açılıp kapanmayı sürdürmez.
- **Yalnızca GERÇEK production dağıtımından yayınlanabilir** (`IS_PRODUCTION_DEPLOY`): bir önizlemeden
  yayınlamak, kullanıcıların hiç erişemeyeceği bir derlemeyi duyurur ve HERKESE yanlış güncelleme
  ekranı gösterirdi. `NEXT_PUBLIC_BUILD_ID` "dev" ya da eksikse de reddedilir.
- **Sürüm numarası danışma kilidi (`pg_advisory_xact_lock`) altında hesaplanır:** iki yöneticinin
  aynı anda yayınlaması durumunda biri bekler, sıralama bozulmaz. Ayrıca `version` sütunu benzersiz;
  `onConflictDoNothing` + kontrol, teorik bir çakışmada da yarış koşulu oluşturmaz.
- **`/api/version` süre bazlı örnek-içi önbellek** (20 sn): her istemcinin 5 dakikalık yoklaması
  veritabanını gereksiz yormasın diye. Veritabanı hatası ekrana YANSITILMAZ (eski değer varsa o
  döner, yoksa "duyuru yok" — asla yanlış bir güncelleme istemi üretilmez).
- **Sürüm notları saf doğrulamadan geçer** (`validateReleaseNotes`): boş satır/fazla boşluk temizlenir,
  en fazla 12 madde, madde başına 200 karakter.

## Sonraki
- Sürüm listesi/geri alma arayüzü yalnızca "yayınla" formuna sahip; geçmiş yayınları düzenleme/silme
  YOK (kasıtlı — sürüm kaydı da bir tür denetim izidir).
- Yayın anonsu şu an yalnızca `/api/version` yoklamasıyla dağılıyor; Faz 5'teki realtime altyapısı
  (Cloudflare Durable Objects) bağlanınca anlık push'a çevrilebilir.

## Doğrulanması ZORUNLU olanlar
1. `pg_advisory_xact_lock` çağrısının Neon'un `neon-serverless` sürücüsünde bir transaction içinde
   (`db.transaction`) beklendiği gibi çalışması (ADR 0005'te aynı sürücü için benzer bir not vardı).
2. `NEXT_PUBLIC_BUILD_TIME`'ın Vercel'de her production dağıtımında GERÇEKTEN farklı bir değer alması
   (aynı build'in yeniden çalıştırılması durumunda `new Date().toISOString()` derleme anında sabitlenir,
   sorun yok; ama Vercel'in build önbelleğe alma davranışı bunu etkileyebilir — dağıtımdan sonra
   `/api/version` çıktısı elle kontrol edilmeli).
