# ADR 0014 — DMCA talep formu, hata bildirimi ve yönetim arayüzünün tamamlanması

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 7

## Karar
- **DMCA: yalnızca talep FORMU ve kuyruk yazıldı, "DMCA Politikası" metni BİLİNÇLİ OLARAK YAZILMADI.**
  Form, 17 U.S.C. § 512(c)(3)'ün asgari unsurlarını (kimlik/iletişim, eserin tanımı, ihlal edildiği
  iddia edilen yer, iyi niyet beyanı, doğruluk beyanı, elektronik imza) toplar; `validateDmcaForm` bunların
  eksiksiz olduğunu kontrol eder, talebin HUKUKEN geçerli olup olmadığına karar VERMEZ. SerialAnime'nin
  yükümlülüklerini, karşı bildirim sürecini ve tekrarlayan ihlalci politikasını anlatan metin hukuki
  nitelikte olduğundan avukat incelemesinden geçmeden yazılmadı (starter prompt M19'daki "metinler
  hukuki incelemeden geçmeden yayınlanmaz" kuralıyla tutarlı). Aynı sebeple Gizlilik Politikası ve
  Kullanım Şartları sayfaları hâlâ "yakında" yer tutucusu — bu bir eksiklik değil, bilinçli bir sınır.
- **Karar → içerik kaldırma otomatik DEĞİL:** `accepted` kararı talebi kaydeder ve denetim günlüğüne
  yazar, ama ilgili içeriği kendisi KALDIRMAZ. DMCA talebi serbest metin bir URL'ye işaret eder; bunu
  ürün içi bir hedef kimliğine (gönderi/yorum/bölüm) güvenle eşlemek, video kaynağı kararına (Faz 9)
  bağlı. Şimdilik moderatör içeriği rapor kuyruğundan ya da doğrudan ayrıca kaldırır.
- **Karşı bildirim süreci modellenmedi:** `counter_noticed` yalnızca bir durum; karşı bildirimin
  kendisini toplayan form/akış YOK (hukuki içerik gerektirir, yukarıdaki sebeple).
- **Anonim gönderim, e-posta bazlı sınır:** DMCA ve hata bildirimi hesap gerektirmez. DMCA'da saatte
  5 talep/e-posta; hata bildiriminde (hesaplıysa) saatte 10 bildirim/kullanıcı. **Anonim hata
  bildirimlerinde şu an HİÇBİR sınır yok** (IP'yi kalıcı saklamak istemediğimiz için) — kötüye
  kullanım görülürse Turnstile (Faz 1'in açık maddesi) eklenmeli. Bu bilinçli kabul edilen bir risk.
- **Yeni izin `bugs.review`** (Moderatör rolüne dahil). Hata triyajı her projede moderasyondan ayrı bir
  iş olabilir; ayrı bir izin olması, ileride "Geliştirici" gibi bir rolün yalnızca bunu almasına izin verir.
- **Yönetim arayüzü tamamlandı:** Moderasyon Paneli artık rapor kuyruğu, DMCA kuyruğu, hata bildirimleri,
  yaptırım formu, rol yöneticisi (oluştur/ata/geri al), sürüm yayınlama ve denetim günlüğünü gösteriyor.
  Her bölüm sunucuda KENDİ iznine göre koşullu render edilir VE ilgili API'si aynı izni ayrıca zorlar.
  Denetim günlüğünü herhangi bir yönetim yetkisine sahip kişi OKUYABİLİR (ekip içi şeffaflık), kimse
  DEĞİŞTİREMEZ.

## Bilinen eksikler
- Rapor kartında içerik önizlemesi yok (yalnızca hedef kimliği).
- Yaptırımı kaldırma (erken sonlandırma) için arayüz/API yok; `revokedAt` sütunu hazır ama yazan kod yok.
- Rol yöneticisinde rolü silme/düzenleme yok (yalnızca oluşturma ve atama).
- Bir kullanıcının mevcut yaptırım geçmişini görüntüleme arayüzü yok (API `GET /api/admin/sanctions` hazır).

## Doğrulanması ZORUNLU olanlar
1. `legal.ts` şeması için `pnpm db:generate` çıktısı.
2. Yönetim panelinin gerçek bir Kurucu hesabıyla uçtan uca denenmesi: `FOUNDER_EMAIL` → rol atama →
   başka bir hesaba Moderatör verme → o hesapta yalnızca Moderatör bölümlerinin görünmesi.
3. **Avukat incelemesi:** DMCA politikası metni, Gizlilik Politikası, Kullanım Şartları ve Topluluk
   Kuralları yayından ÖNCE hukuki incelemeden geçmeli.
