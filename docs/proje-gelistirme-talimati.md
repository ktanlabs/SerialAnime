# Proje Geliştirme Talimatı — Kapsamlı Web Platformu Redesign ve Geliştirme

> **Durum: YÜRÜRLÜKTE.** 20 Kasım 2026'dan itibaren geliştirme yalnızca bu talimata göre ilerler.
> Önceki metin `baslangic-promptu.md` arşivlenmiştir; bu talimatla çeliştiği yerde bu talimat kazanır.
> Bu dosya kullanıcı tarafından verilen metnin birebir kaydıdır; değiştirilmez, yalnızca kullanıcı
> isteğiyle güncellenir.

---

## 1. PROJENİN AMACI VE VİZYONU

Bu proje, profesyonel seviyede bir anime izleme ve topluluk platformudur. Projenin ciddi yatırım desteği bulunmaktadır. Dolayısıyla sıradan bir kişisel proje, basit bir web sitesi veya yalnızca görsel açıdan iyi görünen bir demo geliştirmiyoruz. Gerçek kullanıcıların kullanacağı, ölçeklenebilir, sürdürülebilir, yüksek performanslı ve ticari ürün standartlarına uygun bir platform geliştiriyoruz.

Bu nedenle geliştirme sürecinde profesyonel bir yazılım ekibi gibi hareket etmeni bekliyorum.

Temel hedefimiz: Netflix, Prime Video ve Disney+ gibi büyük yayın platformlarının kullanıcı deneyimini; Twitter/X gibi sosyal platformların topluluk özelliklerini ve Duolingo gibi uygulamaların kullanıcı bağlılığı mekaniklerini referans alan, kendine özgü bir marka kimliği bulunan üst düzey bir anime platformu oluşturmak.

Referans platformların tasarımlarını doğrudan kopyalama. Bunların tasarım prensiplerini, kullanıcı deneyimi yaklaşımlarını, etkileşim modellerini ve görsel kalitelerini analiz ederek kendi platformumuza uyarlamalısın.

Yaptığın hiçbir değişikliği yalnızca yüzeysel bir düzenleme olarak değerlendirme. Her sayfanın bilgi mimarisini, görsel hiyerarşisini, kullanıcı akışlarını, etkileşimlerini ve responsive davranışlarını yeniden değerlendir.

---

## 2. GELİŞTİRME STRATEJİSİ VE ÖNCELİKLER

Proje üç ana uygulama/platformdan oluşacak:

1. Web sitesi.
2. Android ve iOS uygulamaları.
3. Android TV uygulaması.

Ancak geliştirme sıralaması kesinlikle şu şekilde olmalıdır:

**1. Aşama: Web platformunun tamamen geliştirilmesi.**

Öncelikle web sitesinin mevcut bütün sayfalarını, özelliklerini, tasarım sistemini ve kullanıcı deneyimini geliştireceğiz. Web platformu tamamlanmadan mobil uygulama geliştirmeye başlamayacağız.

**2. Aşama: Android ve iOS uygulamaları.**

Web platformu tamamlandıktan sonra mobil uygulamaları sıfırdan geliştireceğiz.

**3. Aşama: Android TV uygulaması.**

Son olarak televizyon kullanımına özel, uzaktan kumandayla rahatça kontrol edilebilen bir Android TV uygulaması geliştireceğiz.

### Gelecekteki uygulamalarla uyumluluk

Uygulamalar için önceliğimiz Rust programlama dilidir. Mümkün olduğu ölçüde Rust kullanmanı istiyorum.

Ancak Rust'ı her katmana zorla uygulama. Android, iOS ve Android TV platformlarının teknik gereksinimlerini değerlendirerek en doğru mimariyi belirle.

Rust'ın ortak iş mantığı, veri işleme, medya altyapısı veya diğer uygun katmanlarda kullanılabilirliğini araştır. Gerekli olduğunda Kotlin, Swift veya platforma özgü teknolojileri kullanmaktan çekinme.

Önemli olan yalnızca Rust kullanmak değil, yüksek performanslı ve sürdürülebilir bir sistem oluşturmaktır.

Web sitesi geliştirilirken ileride yapılacak uygulamaları da düşünmelisin:

- Ortak API ve veri modelleri oluşturulmasına uygun bir mimari kullan.
- Kullanıcı, profil, anime, bölüm, izleme geçmişi, favoriler, bildirimler ve topluluk verileri tutarlı olmalı.
- Tasarım tokenları, renkler, tipografi, ikonografi ve temel UI davranışları platformlar arasında uyarlanabilir olmalı.
- Web ve uygulamalar aynı hesap sistemi ve kullanıcı verileri üzerinden çalışmalı.
- Bir platformda yapılan değişiklikler diğer platformlarda da senkronize edilmeli.
- Platformlar arası özellik farklılıkları bilinçli olarak yönetilmeli.

Android ve iOS uygulamaları web sitesiyle mümkün olduğunca aynı özelliklere, aynı sayfa kapsamına ve aynı tasarım kimliğine sahip olmalı.

Android TV uygulamasında ise televizyon kullanımına uygun sadeleştirilmiş bir deneyim sunulabilir.

**Şu an yalnızca web platformunu geliştiriyoruz.** Mobil ve TV uygulamalarına geçme. Ancak mimariyi bu gelecek hedeflerini düşünerek kur.

---

## 3. İLK ADIM: MEVCUT PROJENİN KAPSAMLI ANALİZİ

Kod yazmaya başlamadan önce mevcut projeyi detaylı şekilde incele.

Rastgele değişiklikler yapma. Önce mevcut sistemin nasıl çalıştığını anlamalısın.

İncelemen gerekenler:

- Mevcut framework ve teknoloji yığını.
- Proje klasör yapısı ve mimarisi.
- Mevcut sayfalar ve component yapıları.
- Routing sistemi.
- Backend ve API mimarisi.
- Veritabanı yapısı ve ilişkileri.
- Authentication ve authorization sistemi.
- Kullanıcı profili ve hesap yönetimi.
- Anime ve bölüm veri modelleri.
- Video oynatma altyapısı.
- Mesajlaşma ve topluluk sistemleri.
- Mevcut tasarım sistemi ve stiller.
- Kullanılan UI, animasyon ve yardımcı kütüphaneler.
- Responsive davranışlar.
- Mevcut hatalar ve eksik özellikler.
- Performans, güvenlik ve SEO durumu.

Mevcut çalışan özellikleri koru. Bir özelliği yeniden geliştirirken mevcut işlevselliği bozmamaya dikkat et.

Mevcut mimari yeterliyse onu geliştir. Gerçekten gerekli olduğunda refactor veya teknoloji değişikliği yap. Sırf farklı bir teknoloji kullanmak için çalışan sistemi gereksiz yere değiştirme.

İlk analizden sonra kısa bir teknik değerlendirme ve uygulama planı oluştur. Ardından geliştirmeye başla. Planlama aşamasında takılı kalma.

---

## 4. TASARIM FELSEFESİ VE GÖRSEL KALİTE

Tasarım, bu projenin en önemli önceliklerinden biridir.

Referans alacağın platformlar:

- **Netflix:** İçerik keşfi, ana sayfa düzeni, görsel hiyerarşi, içerik kartları ve izleme deneyimi.
- **Prime Video:** İçerik detay sayfaları, medya kontrolleri ve premium yayın deneyimi.
- **Disney+:** Koleksiyonlar, içerik kategorileri ve görsel sunum.
- **Twitter/X:** Sosyal etkileşim, topluluk akışı ve kullanıcı deneyimi.
- **Duolingo:** İlerleme sistemi, streak mekanikleri, animasyonlar ve kullanıcı bağlılığı.

Bu platformların tasarım kalitesini referans al. Ancak projemizin kendine ait, tutarlı ve tanınabilir bir görsel kimliği olmalı.

### Tasarım standartları

- Mobile-first yaklaşımı benimse.
- Her sayfa tamamen responsive olmalı.
- Masaüstü, tablet ve mobil deneyimlerini ayrı ayrı düşün.
- Gerektiğinde farklı ekran boyutları için farklı yerleşimler kullan.
- Görsel hiyerarşi güçlü ve anlaşılır olmalı.
- Tipografi, boşluklar, renkler ve kontrast tutarlı olmalı.
- Kartlar, butonlar, menüler ve etkileşimli bileşenler aynı tasarım dilini kullanmalı.
- Gereksiz görsel kalabalıktan kaçın.
- Her sayfada profesyonel bir görsel denge oluştur.
- Loading, empty, error, success ve disabled durumlarını tasarla.
- Skeleton loading ve uygun geçiş animasyonları kullan.
- Dark mode ve mevcut tema seçeneklerini değerlendirerek tutarlı hâle getir.

### Tasarım sistemi

Bütün siteyi ortak bir Design System üzerinden geliştir.

Bu sistemde en azından şunlar bulunmalı:

- Renk paleti ve semantic renk tokenları.
- Tipografi sistemi.
- Spacing sistemi.
- Border radius değerleri.
- Gölge ve yüzey stilleri.
- İkonografi.
- Buton varyasyonları.
- Input ve form bileşenleri.
- Modal, drawer ve popover bileşenleri.
- Kart ve liste bileşenleri.
- Navigasyon bileşenleri.
- Toast ve bildirim bileşenleri.
- Loading ve skeleton bileşenleri.
- Responsive breakpoint kuralları.
- Animasyon ve geçiş standartları.

Aynı işlevi gerçekleştiren bileşenler farklı sayfalarda farklı görünümler kazanmamalı.

Gerekli gördüğün UI ve animasyon kütüphanelerini araştırıp kullanabilirsin. Ancak her kütüphaneyi yalnızca gerçekten değer kattığı zaman projeye dahil et. Bakımı yapılmayan, gereksiz büyüklük oluşturan veya mevcut mimariyle uyumsuz bağımlılıklardan kaçın.

---

## 5. ANA SAYFA — NETFLIX KALİTESİNDE YENİDEN TASARIM

Ana sayfayı kapsamlı şekilde yeniden tasarla.

Yalnızca birkaç anime kartı ve üst menü ekleyerek işi tamamlamış sayma. Ana sayfanın bütün içerik hiyerarşisini, keşif deneyimini ve etkileşimlerini yeniden oluştur.

### Üst navigasyon

Profesyonel bir navigasyon sistemi oluştur.

İçermesi gereken temel unsurlar:

- Platform logosu.
- Ana sayfa.
- Keşfet.
- Anime kategorileri.
- Topluluk.
- İzleme listem.
- Arama.
- Bildirimler.
- Mesajlar.
- Kullanıcı profili ve hesap menüsü.

Mobil navigasyonu ayrıca tasarla. Gereksiz yatay sıkışmadan kaçın.

### Hero alanı

Netflix benzeri, etkileyici bir featured content alanı oluştur.

- Büyük arka plan görseli.
- Gradient ve okunabilirlik katmanları.
- Anime başlığı.
- Kısa açıklama.
- Türler ve temel bilgiler.
- İzlemeye başla butonu.
- Detayları görüntüle butonu.
- Gerekli olduğunda fragman önizlemesi.
- İçerik değiştirme veya carousel desteği.

Hero alanı statik bir afiş gibi görünmemeli. Kullanıcının dikkatini çeken, görsel açıdan güçlü ve işlevsel bir alan olmalı.

### İçerik bölümleri

Kullanıcıya ve içerik verilerine göre dinamik olarak oluşturulan içerik satırları tasarla.

Örnekler:

- Sana Özel.
- Kaldığın Yerden Devam Et.
- Şu Anda Popüler.
- En Çok İzlenen Animeler.
- Yeni Eklenenler.
- Bu Sezonun Animeleri.
- Trend Olanlar.
- Editörün Seçimleri.
- Son Eklenen Bölümler.
- En Yüksek Puanlı Animeler.
- Türlerine Göre Keşfet.
- Toplulukta Konuşulanlar.

Bunlar sabit ve anlamsız bölümler olarak kalmamalı. Gerçek verilerle beslenmeli.

### Anime kartları

Anime kartlarını baştan tasarla.

- Kaliteli poster ve görsel sunumu.
- Hover ve focus efektleri.
- Başlık ve temel içerik bilgileri.
- Puan, tür ve yayın durumu.
- İzleme ilerlemesi.
- Hızlı detay görüntüleme.
- İzleme listesine ekleme.
- Uygun alanlarda içerik önizlemesi.

Kartların masaüstü ve mobil etkileşimlerini ayrı ayrı optimize et.

Sayfa boyunca gereksiz animasyonlar kullanma. Görsel kaliteyi artıran, akıcı ve performanslı hareketler tercih et.

---

## 6. ANİME DETAY SAYFASI

Anime detay sayfasını tamamen yeniden oluştur.

Bu sayfa büyük yayın platformlarının içerik detay sayfalarıyla aynı kalite seviyesinde olmalı.

### Sayfa içeriği

- Büyük hero/banner görseli.
- Anime posteri.
- Anime başlığı ve alternatif isimleri.
- Kısa ve uzun açıklama.
- Kullanıcı puanları.
- Türler ve etiketler.
- Yayın durumu.
- Yayın tarihi ve sezon bilgileri.
- Bölüm sayısı.
- Yapım stüdyosu.
- Gerekli olduğunda yaş sınıflandırması.
- Fragman ve medya galerisi.
- İzlemeye başla.
- İzleme listesine ekle.
- Favorilere ekle.
- Paylaş.
- Kullanıcı değerlendirmeleri.
- Benzer animeler.
- Önerilen içerikler.

### Bölüm sistemi

Sezonlar ve bölümler için profesyonel bir arayüz oluştur.

- Sezon seçimi.
- Bölüm listesi.
- Bölüm numarası ve başlığı.
- Bölüm açıklaması.
- Thumbnail.
- Yayın tarihi.
- İzlenme durumu.
- İzlemeye devam et.

Kullanıcı içerik içerisinde kaybolmamalı. Navigasyon açık ve anlaşılır olmalı.

Mobil deneyimde bölüm listeleri ve sezon seçimi ergonomik olmalı.

---

## 7. ANİME İZLEME SAYFASI VE VIDEO PLAYER

Player sistemini sıfırdan tasarla.

Bu alan, Netflix ve Prime Video gibi platformların medya deneyimleri referans alınarak oluşturulmalı.

Sadece standart bir video elementi kullanıp üzerine birkaç buton yerleştirme. Profesyonel bir video oynatıcı deneyimi oluştur.

### Player arayüzü

- Sinematik ve geniş oynatma alanı.
- Tam ekran desteği.
- Play/Pause.
- İlerleme çubuğu.
- Geçerli süre ve toplam süre.
- Ses kontrolü.
- Kalite seçimi.
- Altyazı seçimi.
- Ses dili seçimi.
- Oynatma hızı.
- Önceki ve sonraki bölüm.
- Bölüm bilgisi.
- Ayarlar menüsü.
- Klavye kısayolları.
- Mobil dokunmatik kontroller.
- Otomatik oynatma.
- Sonraki bölüm geri sayımı.
- İzleme ilerlemesini kaydetme.
- Kaldığı yerden devam etme.

Gerektiğinde intro/outro atlama, bölüm sonu geçişleri, PiP ve altyazı özelleştirme gibi gelişmiş özellikleri de değerlendir.

### Player UX

- Kontroller belirli süre işlem yapılmadığında otomatik gizlenmeli.
- Kullanıcı ekrana dokunduğunda veya hareket ettiğinde kontroller tekrar görünmeli.
- Mobil ve masaüstü kontrolleri ayrı şekilde optimize edilmeli.
- Yükleniyor, hata, bağlantı sorunu ve içerik bulunamadı durumları tasarlanmalı.
- Ağ ve oynatma hataları kullanıcıya anlaşılır şekilde gösterilmeli.
- İzleme pozisyonu güvenilir şekilde kaydedilmeli.
- Kullanıcı bölümü kapattığında veya başka cihaza geçtiğinde ilerlemesi senkronize edilebilmeli.

Player yalnızca tasarım olarak değil, mevcut medya altyapısıyla teknik olarak da entegre çalışmalı.

---

## 8. TOPLULUK — TWITTER/X BENZERİ SOSYAL PLATFORM

Topluluk sayfasını önemli ölçüde geliştir.

Bu sistem basit bir yorum alanından ibaret olmamalı. Kendi içinde güçlü özelliklere sahip bir sosyal platform gibi çalışmalı.

### Gönderi sistemi

- Gönderi oluşturma.
- Metin paylaşımı.
- Görsel ve medya ekleme.
- Gönderiyi düzenleme.
- Gönderiyi silme.
- Beğenme.
- Yanıt verme.
- Yeniden paylaşma.
- Alıntılayarak paylaşma.
- Kaydetme.
- Gönderi bağlantısı paylaşma.
- Hashtag desteği.
- Kullanıcı etiketleme.

### Akış sistemi

- Sana Özel akışı.
- Takip edilenler akışı.
- Trend gönderiler.
- Popüler konular.
- Yeni gönderiler.
- Keşfet.
- Gönderi arama.
- Filtreleme ve sıralama.

### Kullanıcı ve etkileşim sistemi

- Kullanıcı takip etme.
- Takipten çıkma.
- Takipçi listesi.
- Takip edilenler listesi.
- Kullanıcı profiline gitme.
- Kullanıcı hakkında bilgi görüntüleme.
- Etkileşim bildirimleri.
- Kullanıcı engelleme.
- Kullanıcı sessize alma.
- Gönderi şikâyet etme.

### Moderasyon ve güvenlik

Topluluk sistemi geliştirilirken moderasyon özelliklerini ihmal etme.

- Spam önleme.
- İçerik şikâyet sistemi.
- Kullanıcı engelleme.
- Yasaklı kelime ve içerik filtreleri.
- Rate limiting.
- Yetki kontrolleri.
- Gerekli yönetici ve moderatör araçları.

Tüm etkileşimler gerçekten çalışmalı. Sadece görsel butonlar oluşturup işlevsiz bırakma.

---

## 9. MESAJLAŞMA SİSTEMİ

Mesajlaşma sayfasını ve mesajlar bölümünü baştan tasarla.

Profesyonel, hızlı ve modern bir mesajlaşma deneyimi oluştur.

### Özellikler

- Birebir mesajlaşma.
- Gerçek zamanlı mesaj gönderme ve alma.
- Konuşma listesi.
- Kullanıcı arama.
- Okunmamış mesaj göstergesi.
- Okundu bilgisi.
- Mesaj gönderim durumu.
- Yazıyor göstergesi.
- Çevrimiçi durumu.
- Son görülme.
- Görsel ve medya paylaşımı.
- Mesaj silme.
- Mesaj düzenleme.
- Mesajlara yanıt verme.
- Konuşmayı arşivleme.
- Konuşmayı sessize alma.
- Kullanıcı engelleme.
- Mesaj arama.

Mesajlaşma altyapısının mevcut backend ile uyumlu olmasını sağla.

Gerçek zamanlı iletişim için uygun teknolojiyi değerlendir. Veritabanı işlemleri, bağlantı yönetimi ve mesaj senkronizasyonu güvenilir olmalı.

Mobil ekranda mesajlaşma deneyimi öncelikli olarak tasarlanmalı.

---

## 10. LOGIN, SIGNUP VE KİMLİK DOĞRULAMA

Giriş, kayıt ve hesap kurtarma sayfalarını tamamen yeniden tasarla.

Sayfalar profesyonel, modern ve platformun genel tasarım diliyle uyumlu olmalı.

### Gerekli sayfalar

- Login.
- Signup.
- Şifremi unuttum.
- Şifre yenileme.
- E-posta doğrulama.
- Gerekli olduğunda hesap aktivasyonu.
- Oturum ve güvenlik kontrolleri.

### Kullanıcı deneyimi

- Form validasyonları.
- Anlaşılır hata mesajları.
- Loading durumları.
- Başarılı işlem bildirimleri.
- Şifre görünürlüğü kontrolü.
- Şifre gücü göstergesi.
- Mobil uyumlu form tasarımları.

### Güvenlik

Mevcut authentication sistemini incele ve gerekli güvenlik iyileştirmelerini yap.

- Parola güvenliği.
- Güvenli oturum yönetimi.
- Yetkilendirme.
- Güvenli parola sıfırlama.
- Rate limiting.
- Gerekli CSRF ve XSS korumaları.
- Hassas kullanıcı verilerinin korunması.

Güvenlik önlemlerini yalnızca frontend üzerinde uygulamakla yetinme. Backend kontrollerini de gerçekleştir.

---

## 11. KAYIT SONRASI KİŞİSELLEŞTİRME — ONBOARDING STEPPER

Kullanıcı kayıt işlemini tamamladıktan sonra doğrudan ana sayfaya gönderilmemeli.

Önce profesyonel bir onboarding deneyimi sunulmalı.

Bu deneyimin başlığı örneğin:

> "Deneyiminizi Özelleştirelim"

Kullanıcı adım adım ilerleyerek profilini ve içerik tercihlerini oluşturabilmeli.

### Örnek adımlar

**Adım 1 — Hoş Geldin**

Kullanıcıya platformu tanıtan kısa ve şık bir karşılama ekranı.

**Adım 2 — Kullanıcı Profili**

- Görünen ad.
- Kullanıcı adı.
- Profil fotoğrafı.
- Kısa biyografi.

**Adım 3 — Favori Türler**

Kullanıcı sevdiği anime türlerini seçebilmeli.

Örnekler: Action, Adventure, Comedy, Drama, Fantasy, Horror, Mystery, Romance, Sci-Fi, Slice of Life, Sports, Supernatural.

Birden fazla seçim yapılabilmeli.

**Adım 4 — Anime Tercihleri**

- Favori anime türleri.
- Sevilen içerik temaları.
- Tercih edilen anime türleri veya formatları.
- İzleme tercihleri.

**Adım 5 — İlgi Alanları ve Topluluk**

Kullanıcı hangi içerikleri ve topluluk konularını takip etmek istediğini seçebilmeli.

**Adım 6 — Özet ve Tamamlama**

Seçimleri özetleyen bir ekran sun. Kullanıcı tercihlerini değiştirebilsin ve işlemi tamamlayabilsin.

### Onboarding teknik gereksinimleri

- Stepper yapısı.
- İlerleme göstergesi.
- Geri ve ileri butonları.
- Form validasyonları.
- Seçimlerin kaydedilmesi.
- Sayfa yenilendiğinde ilerlemenin mümkün olduğunca korunması.
- Mobil uyumlu etkileşimler.
- İlk girişte çalışması.
- Tamamlanmış kullanıcıların tekrar onboarding'e zorlanmaması.

Onboarding tamamlandığında bu bilgiler kişiselleştirilmiş öneri sisteminde kullanılabilmeli.

---

## 12. AYARLAR — KAPSAMLI HESAP YÖNETİMİ

Ayarlar sayfasını tamamen yeniden oluştur.

Mevcut tasarımın üzerine küçük eklemeler yapmak yerine tüm bilgi mimarisini değerlendir.

Kullanıcı aradığı ayarı kolayca bulabilmeli.

### Ayar kategorileri

**Hesap ayarları**

- Hesap bilgileri.
- E-posta.
- Şifre değiştirme.
- Hesap doğrulama.
- Hesap silme.

**Profil ayarları**

- Görünen ad.
- Kullanıcı adı.
- Biyografi.
- Profil fotoğrafı.
- Kapak fotoğrafı.
- Profil görünürlüğü.

**Gizlilik**

- Profil gizliliği.
- Takipçi izinleri.
- Mesaj izinleri.
- Çevrimiçi durumunun görünürlüğü.
- Engellenen hesaplar.
- Sessize alınan hesaplar.

**Bildirimler**

- E-posta bildirimleri.
- Uygulama bildirimleri.
- Topluluk bildirimleri.
- Yeni mesaj bildirimleri.
- Takip bildirimleri.
- Anime ve bölüm bildirimleri.
- Bildirim sıklığı.

**İzleme ayarları**

- Otomatik sonraki bölüm.
- Otomatik oynatma.
- Varsayılan ses dili.
- Varsayılan altyazı dili.
- Video kalitesi.
- İzleme geçmişi ayarları.

**Görünüm**

- Tema.
- Renk tercihleri.
- Arayüz yoğunluğu.
- Animasyon tercihleri.
- Metin boyutu.

**Güvenlik**

- Aktif oturumlar.
- Cihaz yönetimi.
- Oturum kapatma.
- Güvenlik geçmişi.
- Uygun olduğunda iki aşamalı doğrulama.

Ayarların kategorilere ayrıldığı, kolay gezilebilir ve mobilde kullanımı rahat bir arayüz oluştur.

Her ayarın gerçekten backend ve kullanıcı tercihleriyle çalışmasını sağla.

---

## 13. PROFİL SİSTEMİ VE PROFİL ÖZELLEŞTİRME

Profil sayfasını çok büyük ölçüde geliştir.

Platformun en önemli kişiselleştirme alanlarından biri olmalı.

### Profil sayfası

- Profil fotoğrafı.
- Kapak görseli.
- Kullanıcı adı.
- Görünen ad.
- Biyografi.
- Takipçi sayısı.
- Takip edilen sayısı.
- Katılım tarihi.
- Kullanıcı istatistikleri.
- İzleme geçmişi.
- Favori animeler.
- İzleme listeleri.
- Topluluk gönderileri.
- Başarımlar.
- Streak durumu.

### Profil özelleştirme

Kullanıcı kendi profilini kişiselleştirebilmeli.

- Profil fotoğrafı seçimi.
- Kapak fotoğrafı seçimi.
- Renk teması.
- Profil arka planı.
- Profil düzeni.
- Öne çıkan animeler.
- Favori içerikler.
- Profil rozetleri.
- Özel başlıklar.
- Başarım vitrinleri.

Gelecekte eklenebilecek özelleştirmeler için genişletilebilir bir yapı oluştur.

Özelleştirme seçeneklerini kontrolsüz şekilde çoğaltıp görsel karmaşa yaratma. Kullanıcıya güçlü ama düzenli bir kişiselleştirme deneyimi sun.

---

## 14. STREAK VE BAŞARIM SİSTEMİ — DUOLINGO REFERANSI

Streak sistemini baştan tasarla.

Duolingo'nun kullanıcı bağlılığı, ilerleme göstergeleri ve ödül animasyonlarından ilham al.

Ancak platformun anime temasına uygun özgün bir sistem oluştur.

### Streak özellikleri

- Günlük streak sayacı.
- Günlük aktivite takibi.
- Streak takvimi.
- Günlük hedefler.
- Başarımlar.
- Rozetler.
- Kullanıcı seviyeleri.
- İlerleme göstergeleri.
- Streak kırılma uyarıları.
- Günlük hedef tamamlama animasyonu.

### Animasyonlar

- Streak kazanma animasyonu.
- Yeni başarı kazanma animasyonu.
- Seviye atlama animasyonu.
- Günlük hedef tamamlama animasyonu.
- Ödül ve rozet gösterimi.

Animasyonlar kaliteli, akıcı ve dikkat çekici olmalı. Kullanıcıyı rahatsız edecek kadar uzun veya sürekli tekrarlanan animasyonlardan kaçın.

### Sistem mantığı

Streak hesaplaması güvenilir olmalı ve backend üzerinden yönetilmeli.

Saat dilimleri, gün değişimi ve günlük aktivite kontrolleri doğru çalışmalı.

Kullanıcının yalnızca sayfayı açarak veya sistemi manipüle ederek streak kazanmasını engelle.

Kullanıcıya anlamlı bir günlük aktivite tanımla. Örneğin belirli bir izleme veya topluluk etkileşimi koşulu.

---

## 15. DİĞER BÜTÜN SAYFALARIN GELİŞTİRİLMESİ

Yukarıda sayılan sayfalarla sınırlı kalma.

Mevcut projedeki bütün sayfaları incele ve tamamını aynı kalite standardına getir.

Özellikle:

- Arama sayfası.
- Gelişmiş filtreleme.
- Keşfet sayfası.
- Anime kategorileri.
- Tür sayfaları.
- Sezon sayfaları.
- İzleme listeleri.
- İzleme geçmişi.
- Favoriler.
- Bildirim merkezi.
- Takipçiler.
- Takip edilenler.
- Kullanıcı keşfi.
- Kullanıcı profilleri.
- Topluluk gönderi detayları.
- Başarım merkezi.
- Streak detayları.
- Yardım ve destek sayfaları.
- Hata ve boş durum sayfaları.
- 404 sayfası.
- Blog.
- Uygulama indir sayfası.
- Admin Panel.
- Görevler.

Her sayfanın kendi kullanım amacına uygun bir bilgi mimarisi olmalı.

Hiçbir sayfayı yalnızca mevcut tasarımını yeterli gördüğün için geliştirme kapsamının dışında bırakma.

---

## 16. ANİMASYON VE ETKİLEŞİM KALİTESİ

Animasyonlar tasarımın önemli bir parçası olmalı.

Ancak amaç her şeyi hareket ettirmek değil; arayüzü daha akıcı, anlaşılır ve premium hissettirmek.

Gerekli gördüğün animasyon kütüphanelerini araştır ve kullan.

Değerlendirebileceğin teknolojiler arasında Motion, GSAP veya projeye uygun alternatifler bulunabilir.

### Animasyon beklentileri

- Sayfa geçişleri.
- Modal açılma ve kapanma.
- Dropdown ve menü animasyonları.
- Hover ve focus efektleri.
- Kart animasyonları.
- Loading geçişleri.
- Scroll tabanlı animasyonlar.
- Onboarding geçişleri.
- Streak ve başarı animasyonları.
- Bildirim animasyonları.
- Player kontrollerinin görünme ve kaybolma animasyonları.

### Performans kuralları

- Gereksiz re-render oluşturma.
- Animasyonlarda mümkün olduğunca GPU dostu özellikler kullan.
- Mobil cihazlarda performansı koru.
- Gereksiz büyük animasyon kütüphaneleri ekleme.
- Kullanıcının reduced-motion tercihine saygı göster.
- Sürekli çalışan ve batarya tüketen animasyonlardan kaçın.

---

## 17. SEO VE ARAMA MOTORU OPTİMİZASYONU

SEO'yu sonradan eklenecek bir detay olarak değerlendirme. Mimariye ilk aşamadan itibaren dahil et.

### Teknik SEO

- Server-side rendering veya uygun sayfalarda prerendering.
- Doğru HTML semantiği.
- Metadata yönetimi.
- Dinamik title ve description.
- Canonical URL.
- XML sitemap.
- Robots.txt.
- Open Graph.
- Twitter Card metadata.
- Structured Data.
- Breadcrumb yapılandırması.
- Doğru heading hiyerarşisi.
- İç bağlantı mimarisi.
- SEO dostu URL yapıları.

### İçerik SEO'su

Anime detay sayfaları ve herkese açık içerik sayfaları arama motorları tarafından doğru şekilde indekslenebilmeli.

Uygun olduğunda Anime, TVSeries, VideoObject, BreadcrumbList ve diğer ilgili Schema.org yapılarını değerlendir.

Kopya içerik, gereksiz URL parametreleri ve indekslenmemesi gereken özel kullanıcı sayfalarını kontrol altında tut.

### Performans ve Core Web Vitals

- LCP.
- INP.
- CLS.
- Görsel optimizasyonu.
- Lazy loading.
- Font optimizasyonu.
- Code splitting.
- Bundle optimizasyonu.
- Cache stratejileri.
- Gereksiz JavaScript kullanımının azaltılması.

SEO yalnızca metadata eklemekten ibaret değildir. Tarama, indeksleme, performans ve içerik yapısını birlikte ele al.

---

## 18. PERFORMANS, GÜVENLİK VE TEKNİK KALİTE

Bu proje uzun vadede büyüyecek ve yüksek kullanıcı trafiğine ulaşabilecek şekilde geliştirilmelidir.

### Performans

- Gereksiz API isteklerini azalt.
- Verimli veri çekme stratejileri kullan.
- Pagination veya infinite scroll yapısını doğru uygula.
- Image optimization kullan.
- Caching stratejileri oluştur.
- Büyük componentleri gerektiğinde lazy load et.
- Gereksiz dependency ekleme.
- Büyük listelerde uygun optimizasyonları kullan.
- Mobil cihazlarda yüksek performansı koru.

### Güvenlik

- Input validation.
- Output sanitization.
- Authentication ve authorization kontrolleri.
- Rate limiting.
- Güvenli dosya yükleme.
- API güvenliği.
- Kullanıcı verilerinin korunması.
- Yetki yükseltme ve erişim açıklarının önlenmesi.
- Güvenli oturum yönetimi.

### Kod kalitesi

- Modüler mimari.
- Yeniden kullanılabilir componentler.
- Anlaşılır klasör yapısı.
- Type safety.
- Merkezi hata yönetimi.
- Tutarlı naming convention.
- Gerektiğinde unit ve integration testleri.
- Kritik kullanıcı akışları için end-to-end testler.

Kod tekrarından kaçın. Ancak her şeyi aşırı soyutlayarak sistemi gereksiz karmaşık hâle de getirme.

---

## 19. ERİŞİLEBİLİRLİK VE KULLANICI DENEYİMİ

Platform mümkün olduğunca WCAG 2.2 AA standartlarına uygun geliştirilmelidir.

- Klavye navigasyonu.
- Görünür focus durumları.
- Doğru ARIA etiketleri.
- Form açıklamaları.
- Yeterli renk kontrastı.
- Screen reader uyumluluğu.
- Erişilebilir modal ve menüler.
- Klavye ile player kontrolü.
- Reduced motion desteği.

Kullanıcının bir işlemi gerçekleştirmek için gereksiz yere fazla adım atmasını önle.

Arayüz mümkün olduğunca sezgisel olmalı.

---

## 20. İŞLEVSELLİK KURALI — SADECE GÖRSEL OLUŞTURMA

Bu talimattaki en önemli kurallardan biri:

**Sadece güzel görünen ama çalışmayan bir arayüz oluşturma.**

Her buton, menü, form, filtre, sekme ve etkileşim gerçek bir işlev gerçekleştirmeli.

Örneğin:

- Beğeni butonu gerçekten beğeni kaydetmeli.
- Takip butonu takip ilişkisini oluşturmalı.
- İzleme listesi gerçekten güncellenmeli.
- Profil değişiklikleri kaydedilmeli.
- Ayarlar kalıcı olarak uygulanmalı.
- Mesajlar gerçekten gönderilmeli.
- Bildirimler gerçek olaylarla oluşturulmalı.
- Arama sonuçları gerçek verilerden gelmeli.
- Player mevcut video altyapısıyla çalışmalı.
- Streak sistemi backend tarafından doğrulanmalı.

Mevcut backend'de bir özellik yoksa önce mevcut altyapıyı incele. Gerekiyorsa backend, API ve veritabanı tarafını da geliştir.

Gerçek bir entegrasyonun mümkün olmadığı durumlarda sahte veriyi veya geçici çözümü gerçek özellikmiş gibi sunma. Eksikliği açıkça belirt ve entegrasyon için gerekenleri tanımla.

Hiçbir önemli işlemi yalnızca frontend state'inde tutarak kalıcıymış gibi gösterme.

---

## 21. GELİŞTİRME SÜRECİ VE UYGULAMA METODOLOJİSİ

Projeyi tek seferde kontrolsüz değişikliklerle geliştirme.

Öncelik sırası:

**FAZ 1 — Analiz ve Mimari**

- Mevcut projeyi analiz et.
- Eksik ve sorunlu alanları belirle.
- Tasarım sistemi oluştur.
- Teknik geliştirme planını hazırla.
- Gerekli kütüphaneleri değerlendir.

**FAZ 2 — Temel UI ve Tasarım Sistemi**

- Global layout.
- Navigasyon.
- Responsive yapı.
- Design System.
- Ortak componentler.
- Tema altyapısı.

**FAZ 3 — İçerik ve İzleme Deneyimi**

- Ana sayfa.
- Anime detay.
- Anime izleme sayfası.
- Video player.
- Keşfet ve arama.
- İzleme listeleri.

**FAZ 4 — Kullanıcı Sistemi**

- Login.
- Signup.
- Şifre kurtarma.
- Onboarding.
- Profil.
- Profil özelleştirme.
- Ayarlar.

**FAZ 5 — Sosyal Sistem**

- Topluluk.
- Gönderiler.
- Takip sistemi.
- Mesajlaşma.
- Bildirim merkezi.

**FAZ 6 — Gamification**

- Streak.
- Başarımlar.
- Seviyeler.
- Rozetler.
- Animasyonlar.

**FAZ 7 — Optimizasyon ve Test**

- SEO.
- Performans.
- Güvenlik.
- Responsive kontroller.
- Accessibility.
- Testler.
- Hata düzeltmeleri.

Bu fazlar gerektiğinde mevcut mimariye göre küçük parçalara ayrılabilir.

Her faz tamamlandığında ortaya çalışan ve test edilebilir bir sonuç çıkmalı.

---

## 22. TEST VE KALİTE KONTROLÜ

Geliştirdiğin özellikleri tamamlandıktan sonra mutlaka test et. Sadece faz bitince kontrol et.

Özellikle şu ekran boyutlarını dikkate al:

- Küçük mobil cihazlar.
- Standart mobil cihazlar.
- Büyük mobil cihazlar.
- Tablet.
- Laptop.
- Standart masaüstü.
- Geniş ekran.

Testlerde şu durumları kontrol et:

- Tasarım taşmaları.
- Kırık layoutlar.
- Çalışmayan butonlar.
- Bozuk navigasyon.
- API hataları.
- Authentication sorunları.
- Veri kaydetme problemleri.
- Responsive sorunlar.
- Loading ve error durumları.
- Player davranışları.
- Konsol hataları.
- Performans problemleri.

Mümkün olduğunda otomatik testler oluştur ve kritik kullanıcı akışlarını uçtan uca doğrula.

Bir sayfanın yalnızca masaüstünde düzgün görünmesi, tamamlandığı anlamına gelmez.

---

## 23. UYGULANMASI GEREKEN KESİN KURALLAR

1. Hiçbir sayfayı özensiz bırakma.
2. Mevcut tasarımı yalnızca küçük değişikliklerle geçiştirme.
3. Projenin bütün sayfalarını aynı kalite standardına getir.
4. Sadece frontend görselliğiyle yetinme; gerçek işlevselliği de geliştir.
5. Mevcut çalışan özellikleri gereksiz yere bozma.
6. Teknoloji ve kütüphane seçimlerinde güncel, sürdürülebilir ve performanslı çözümleri tercih et.
7. Mobil-first yaklaşımından ödün verme.
8. Tasarım ve etkileşimlerde tutarlılığı koru.
9. Gereksiz karmaşıklık ve dependency ekleme.
10. Güvenliği ve SEO'yu geliştirme sürecinin başından itibaren dikkate al.
11. Geçici çözümleri kalıcı sistemler gibi gösterme.
12. Kullanıcı deneyimini teknik kolaylıklardan daha önemli değerlendir.
13. Çalışmayan veya tamamlanmamış özellikleri gizleme.
14. Her geliştirmeden sonra ilgili testleri çalıştır.
15. Gelecekteki Android, iOS ve Android TV uygulamalarını düşünerek ortak sistemleri doğru tasarla.

---

## 24. SON HEDEF VE BAŞARI KRİTERİ

Ortaya çıkaracağımız platform, kullanıcıya ilk giriş yaptığı andan itibaren profesyonel bir yayın platformunun içerisindeymiş hissi vermeli.

Ana sayfa, anime detay sayfaları, video player, topluluk, mesajlaşma, profil, ayarlar ve diğer tüm ekranlar aynı ürünün parçaları gibi hissettirmeli.

Tasarım sadece estetik açıdan değil; kullanılabilirlik, erişilebilirlik, performans ve tutarlılık açısından da üst düzey olmalı.

Bütün temel kullanıcı akışları eksiksiz çalışmalı.

Platform büyüdüğünde yeni özellikler eklemek mevcut mimariyi bozmayı gerektirmemeli.

Bu projede hedefimiz sıradan bir anime sitesi geliştirmek değil. Büyük yayın ve sosyal medya platformlarıyla aynı profesyonellik seviyesinde, özgün bir dijital ürün ortaya çıkarmak.

Bu nedenle geliştirdiğin her ekranı ve özelliği şu soruyla değerlendir:

> "Bu özellik, gerçekten profesyonel ve milyonlarca kullanıcısı olabilecek bir platformda yayınlanmaya hazır mı?"

Cevap hayırsa geliştirmeye devam et.

Şimdi önce mevcut projeyi detaylı şekilde analiz et. Ardından teknik planı oluştur ve web platformunun geliştirilmesine başla. Önceliğimiz görsel kalite, gerçek işlevsellik, performans ve sürdürülebilir mimaridir.

Bu proje **Ktan Labs** tarafından geliştirilmektedir.
