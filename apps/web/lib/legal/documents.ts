import type { LegalDoc } from "@/components/legal/LegalDocument";
import { LEGAL_ENTITY as E, LEGAL_MIN_AGE } from "@/lib/legal/constants";

const contactLine = E.address
  ? `${E.controllerName}, ${E.address} — e-posta: ${E.email}`
  : `${E.controllerName} — e-posta: ${E.email} (posta adresi talep üzerine yazılı olarak bildirilir)`;

/* ------------------------------------------------------------------ */
export const PRIVACY: LegalDoc = {
  title: "Gizlilik Politikası ve KVKK Aydınlatma Metni",
  intro: [
    `Bu metin, ${E.siteName} (${E.siteUrl}) kullanılırken kişisel verilerinin nasıl işlendiğini 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) m.10 kapsamında açıklar. Hizmeti kullanarak bu metni okuduğunu kabul etmiş olursun; veri işleme faaliyetlerimiz aşağıda anlatılan sınırlar içindedir.`,
  ],
  sections: [
    {
      heading: "Veri sorumlusu",
      paragraphs: [`Veri sorumlusu: ${contactLine}.`, "Kişisel verilerinle ilgili tüm talepleri aynı e-posta adresine iletebilirsin."],
    },
    {
      heading: "İşlediğimiz kişisel veriler",
      items: [
        "Hesap verileri: e-posta adresi, kullanıcı adı, görünen ad, şifren (yalnızca geri döndürülemez özet olarak; düz metin şifreni asla görmeyiz ve saklamayız) ve doğum tarihin.",
        `Doğum tarihi: yalnızca yaş sınırını (${LEGAL_MIN_AGE}) uygulamak ve yaşına uygun içeriği göstermek için saklanır. Yaş aralığın her kullanımda doğum tarihinden yeniden hesaplanır; doğum tarihi sonradan değiştirilemez.`,
        "Google ile giriş yaparsan: Google hesabındaki ad, e-posta adresi ve profil fotoğrafı adresi. Google şifreni bize iletmez.",
        "Geçiş anahtarı (passkey) eklersen: kimlik bilgisi kimliği ve herkese açık anahtar. Özel anahtar ve biyometrik veri (parmak izi, yüz tanıma) cihazından hiçbir zaman çıkmaz.",
        "Mesajlaşma: mesajlar sunucumuzda AES-256-GCM ile şifrelenerek saklanır; içeriği yalnızca sen ve karşı taraf görür. Sohbeti kullanmak için anahtar üretmen, cihaz kaydetmen ya da ek kurulum yapman gerekmez. Şifreleme anahtarı sunucuda tutulduğu için mesajlar uçtan uca şifreli DEĞİLDİR (bkz. Gizlilik Politikası, “Mesajlaşma ve şifreleme”).",
        "Profil ve içerik verileri: biyografi, kütüphanen (izleme durumu, puanlar, bölüm ilerlemesi), özel listeler, yorumlar, gönderiler, takip ilişkileri, bildirimler, görev/XP/rozet kayıtları ve gizlilik ile oynatıcı tercihlerin.",
        "Oturum ve teknik veriler: oturum açtığında IP adresin ile tarayıcı/cihaz bilgin oturum kaydına yazılır; oturum süresince (ve süresi dolana ya da kapatılana kadar) tutulur. Barındırma altyapımız sunucu günlükleri üretir.",
        "Kötüye kullanımı önleme: istek sayısı sınırlaması için IP adresinin geri döndürülemez bir özeti yalnızca kısa süre (dakikalar) tutulur; ham IP adresi bu amaçla saklanmaz.",
        "MyAnimeList bağlarsan: MyAnimeList kullanıcı adın ve hesabına erişim belirteçlerin. Bağlantıyı Ayarlar'dan istediğin an kaldırabilirsin.",
        "Bildirim ve talepler: telif hakkı (DMCA) taleplerinde bildirimi yapan kişinin adı, e-postası ve talep metni; hata bildirimlerinde yazdığın metin ve (verirsen) iletişim bilgin.",
      ],
    },
    {
      heading: "İşleme amaçları ve hukuki sebepler",
      paragraphs: ["Verilerini şu amaçlarla ve KVKK m.5/2'deki şu hukuki sebeplere dayanarak işleriz:"],
      items: [
        "Hesabını oluşturmak, giriş yapmanı sağlamak ve hizmeti sunmak — sözleşmenin kurulması ve ifası (m.5/2-c).",
        "Hesap ve platform güvenliği, sahte hesap ve kötüye kullanımla mücadele, moderasyon ve yaptırımlar — meşru menfaat (m.5/2-f) ve hakkın tesisi, kullanılması veya korunması (m.5/2-e).",
        "Çocukların korunması ve yaşa uygun içerik — hukuki yükümlülük ve meşru menfaat (m.5/2-ç, f).",
        "5651 sayılı Kanun ve diğer mevzuat uyarınca kayıt tutma ve yetkili mercilerin taleplerini yanıtlama — hukuki yükümlülük (m.5/2-ç).",
        "E-posta ile doğrulama, şifre sıfırlama ve güvenlik bildirimleri göndermek — sözleşmenin ifası ve meşru menfaat.",
        "Açık rızana dayanan tercihler (ör. yetişkin içeriğini açma) — açık rıza (m.5/1); rızanı dilediğin zaman Ayarlar'dan geri alabilirsin.",
      ],
    },
    {
      heading: "Verilerin aktarıldığı taraflar",
      paragraphs: [
        "Verilerini satmayız ve reklam amacıyla üçüncü taraflarla paylaşmayız. Hizmeti sunabilmek için şu hizmet sağlayıcıları veri işleyen olarak kullanırız; bunların bir kısmı yurt dışında bulunur ve aktarım KVKK m.9 kapsamındaki şartlar çerçevesinde yapılır:",
      ],
      items: [
        "Vercel — web sitesi barındırma ve sunucu günlükleri.",
        "Neon — veritabanı barındırma.",
        "Resend — doğrulama, şifre sıfırlama ve e-posta değişikliği e-postalarının gönderimi.",
        "Google — yalnızca Google ile giriş yapmayı seçersen kimlik doğrulama; resmi bir YouTube videosu oynatılırsa gömülü oynatıcı.",
        "Cloudflare ve Upstash — canlı çevrimiçi göstergesi ve istek sınırlaması için, bu hizmetler etkinleştirildiyse.",
        "AniList ve MyAnimeList — katalog bilgisi çekmek ve (bağlarsan) listeni içe aktarmak için. Bu hizmetlere kişisel verin iletilmez; MyAnimeList bağlantında yalnızca senin yetkilendirmenle hesabına erişilir.",
      ],
      after: [
        "Ayrıca yasal bir zorunluluk doğarsa (mahkeme kararı, savcılık veya yetkili kurum talebi) ilgili mercilere veri veririz.",
        "Şifre belirlerken, şifrenin bilinen veri sızıntılarında geçip geçmediğini denetlemek için şifrenin SHA-1 özetinin yalnızca ilk 5 karakteri bir sızıntı denetim servisine gönderilir (k-anonimlik); şifren veya tamamı iletilmez.",
      ],
    },
    {
      heading: "Saklama süresi",
      items: [
        "Hesap verilerin, hesabın açık olduğu süre boyunca saklanır.",
        "Hesabının silinmesini talep ettiğinde, yasal saklama yükümlülüğü olan kayıtlar hariç, verilerin makul bir süre içinde (en geç 30 gün) silinir veya anonimleştirilir.",
        "Oturum kayıtları oturum süresince; telif ve moderasyon kayıtları ilgili hakkın korunması için gereken süre boyunca; yasal olarak zorunlu trafik kayıtları ilgili mevzuatın öngördüğü süre boyunca tutulur.",
      ],
    },
    {
      heading: "Çocuklar ve yaş sınırı",
      paragraphs: [
        `${E.siteName}'yi kullanmak için en az ${LEGAL_MIN_AGE} yaşında olmalısın. Bu yaşın altında olduğu anlaşılan hesaplar silinir. 18 yaşından küçük kullanıcılara 18+ içerik hiçbir koşulda gösterilmez; 18 yaşından küçükler hizmeti yasal temsilcilerinin bilgisi ve izniyle kullanmalıdır.`,
      ],
    },
    {
      heading: "Haklarının kullanımı (KVKK m.11)",
      paragraphs: ["Veri sorumlusuna başvurarak şu haklarını kullanabilirsin:"],
      items: [
        "Kişisel verilerinin işlenip işlenmediğini öğrenme ve işlenmişse buna ilişkin bilgi talep etme,",
        "İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,",
        "Yurt içinde veya yurt dışında verilerin aktarıldığı üçüncü kişileri bilme,",
        "Eksik veya yanlış işlenmişse düzeltilmesini isteme,",
        "KVKK m.7'deki şartlar çerçevesinde silinmesini veya yok edilmesini isteme ve bunun aktarıldığı üçüncü kişilere bildirilmesini isteme,",
        "İşlenen verilerin münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhine bir sonuç çıkmasına itiraz etme,",
        "Kanuna aykırı işleme nedeniyle zarara uğrarsan zararın giderilmesini talep etme.",
      ],
      after: [
        `Başvurunu ${E.email} adresine, kimliğini doğrulamamıza yarayacak bilgilerle ve talebini açıkça belirterek iletebilirsin. Başvurular en geç 30 gün içinde ücretsiz sonuçlandırılır (işlemin ayrıca maliyet gerektirmesi halinde mevzuattaki tarife uygulanabilir). Şikayet hakkın saklıdır: Kişisel Verileri Koruma Kurumu'na başvurabilirsin.`,
      ],
    },
    {
      heading: "Güvenlik",
      paragraphs: [
        "Mesajlaşma ve şifreleme: Mesaj metni tarayıcından çıkarken TLS ile, sunucumuzda ise AES-256-GCM ile şifrelenerek saklanır. Veritabanı yedeği ya da kaydı ele geçse bile mesajlar düz metin olarak okunamaz. Ancak şifre çözme anahtarı sunucuda tutulduğu için bu, uçtan uca şifreleme DEĞİLDİR: içerik, yalnızca iletim/kötüye kullanım incelemesi gibi sınırlı hâllerde teknik olarak çözülebilir. Şifreleme bağımsız bir güvenlik denetiminden geçmemiştir. Rahatsız edici kullanıcıları engelleyebilir ve profilinden şikâyet edebilirsin.",
        "Bağlantılar TLS ile şifrelenir; şifreler geri döndürülemez biçimde özetlenir; sızdırılmış şifreler reddedilir; yönetim işlemleri rol bazlı yetkilerle sınırlandırılır ve denetim kaydına yazılır. Hiçbir sistem tamamen risksiz değildir; bir ihlal olması halinde mevzuattaki bildirim yükümlülüklerini yerine getiririz.",
      ],
    },
    {
      heading: "Çerezler",
      paragraphs: ["Çerez ve tarayıcı depolaması kullanımımız Çerez Politikası'nda açıklanmıştır."],
    },
    {
      heading: "Değişiklikler ve iletişim",
      paragraphs: [
        "Bu metni hizmetteki değişikliklere ve mevzuata göre güncelleyebiliriz. Önemli değişiklikleri sitede duyururuz; güncel sürüm her zaman bu sayfadadır.",
        `Sorular ve talepler için: ${E.email}.`,
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
export const TERMS: LegalDoc = {
  title: "Kullanım Şartları",
  intro: [
    `Bu şartlar, ${E.siteName} (${E.siteUrl}) hizmetini kullanımını düzenler. Hesap oluşturarak veya siteyi kullanarak bu şartları, Gizlilik Politikası'nı ve Topluluk Kuralları'nı kabul etmiş olursun. Kabul etmiyorsan hizmeti kullanma.`,
  ],
  sections: [
    {
      heading: "Hizmetin tanımı",
      paragraphs: [
        `${E.siteName}; anime keşfetme, izleme günlüğü ve kütüphane tutma, liste oluşturma, yorum ve gönderi yoluyla topluluk etkileşimi sunan ücretsiz bir platformdur. Hizmetin kapsamını, özelliklerini ve erişilebilirliğini önceden bildirmeksizin değiştirebilir, geçici veya kalıcı olarak durdurabiliriz.`,
        "Katalog bilgileri (başlık, kapak görseli, özet vb.) AniList ve benzeri kaynaklardan alınır; bunların hakları ilgili hak sahiplerine aittir. Video içerikleri yalnızca hak sahibi ve hakkı belgeleyen kayıtla eklenen kaynaklardan sunulur; her kaynakta hak sahibi kayıtlıdır. Bir bölümün kaynağı yoksa o bölüm sitede bulunmaz.",
      ],
    },
    {
      heading: "Üyelik ve uygunluk",
      items: [
        `Hesap açmak için en az ${LEGAL_MIN_AGE} yaşında olmalısın. 18 yaşından küçüksen hizmeti yasal temsilcinin bilgisi ve izniyle kullanmalısın.`,
        "Kayıt sırasında doğru bilgi vermelisin. Doğum tarihin yaş sınırı ve içerik uygunluğu için kullanılır ve sonradan değiştirilemez; yanlış tarih girdiğin tespit edilirse hesabın kapatılabilir.",
        "Hesabının ve giriş bilgilerinin (şifre, geçiş anahtarı, Google hesabın) güvenliğinden sen sorumlusun. Hesabında yetkisiz bir kullanım fark edersen hemen bize bildir.",
        "Başkasını taklit eden, kullanıcı adı ticari marka veya kişi adı ihlali oluşturan ya da topluluk kurallarına aykırı hesaplar kapatılabilir veya kullanıcı adı değiştirilebilir.",
      ],
    },
    {
      heading: "Senin içeriğin",
      paragraphs: [
        "Yorum, gönderi, liste ve biyografi gibi paylaştığın içeriklerin sorumluluğu sana aittir ve içeriğin üçüncü kişilerin haklarını ihlal etmemelidir.",
        `İçeriğin senin kalır. Ancak ${E.siteName}'ye, hizmeti sunmak için içeriğini dünya çapında, süresiz olarak (sen silene kadar), ücretsiz ve münhasır olmayan biçimde barındırma, görüntüleme, çoğaltma ve (teknik gereklilik olarak) biçimini uyarlama hakkı vermiş olursun. İçeriğini sildiğinde bu hak, yedekleme ve yasal saklama süreleri dışında sona erer.`,
      ],
    },
    {
      heading: "Mesajlaşma",
      items: [
        "Mesajlar sunucuda şifrelenerek saklanır; içeriğini yalnızca sen ve karşı taraf görür. İçerik yalnızca şikâyet ya da hukuki bir talep üzerine incelenebilir.",
        "Çocukların korunması için 18 yaşından küçük hesaplar ile yetişkin hesaplar arasında mesajlaşma kapalıdır. Gizli hesaplara ve seni takip etmeyen kişilere yalnızca mesaj isteği gönderilebilir; istek kabul edilene kadar sınırlı sayıda mesaj gönderilebilir.",
        "Taciz, tehdit, spam veya yasa dışı amaçlı mesaj göndermek yasaktır. Rahatsız edici bir kullanıcıyı engelleyebilir ve profilinden şikâyet edebilirsin; bu durumda hesabı yaptırıma tabi tutabiliriz.",
        "Şifreleme anahtarın cihazında durur. Anahtarını veya cihazını kaybedersen eski mesajlarını geri getiremeyiz.",
      ],
    },
    {
      heading: "Yasak davranışlar",
      paragraphs: ["Aşağıdakiler yasaktır; ayrıntılar Topluluk Kuralları'ndadır:"],
      items: [
        "Hukuka aykırı, nefret söylemi, taciz, tehdit, şiddete özendirme veya çocukları istismar eden içerik (çocuk istismarı içeriğine karşı sıfır tolerans uygulanır ve yetkili mercilere bildirilir).",
        "Başkalarının telif hakkı, kişilik hakkı veya gizliliğini ihlal eden içerik; kişisel verilerin izinsiz ifşası.",
        "Spam, yanıltıcı içerik, otomatik araçlarla kötüye kullanım; hizmetin güvenliğini veya işleyişini bozmaya çalışmak; başka hesaplara yetkisiz erişim.",
        "18 yaşından küçüklere yetişkin içeriği göstermeye veya yaş kapısını aşmaya çalışmak.",
      ],
    },
    {
      heading: "Moderasyon ve yaptırımlar",
      paragraphs: [
        "Kuralları ihlal eden içerikleri kaldırabilir, hesapları uyarabilir, süreli veya süresiz susturabilir ya da yasaklayabiliriz. Ağır ihlallerde ve yasal zorunluluk halinde önceden bildirmeden işlem yapılabilir.",
        `Bir yaptırımın hatalı olduğunu düşünüyorsan ${E.email} adresine gerekçenle itiraz edebilirsin; itirazlar makul sürede incelenir.`,
      ],
    },
    {
      heading: "18+ içerik",
      paragraphs: [
        "Yetişkinlere yönelik içerik yalnızca 18 yaşını doldurmuş ve bu içeriği Ayarlar'dan açıkça etkinleştirmiş kullanıcılara gösterilir. Bu kısıtı atlatmaya çalışmak şartların ağır ihlalidir.",
      ],
    },
    {
      heading: "Fikri mülkiyet ve telif hakkı",
      paragraphs: [
        `${E.siteName}'nin yazılımı, tasarımı, adı ve özgün içerikleri bize aittir; izinsiz kopyalanamaz. Telif hakkı ihlali bildirimleri Telif Hakkı ve İçerik Kaldırma Politikası'ndaki usule göre yapılır; usulüne uygun bildirimler üzerine ilgili içerik hızla kaldırılır veya erişime kapatılır.`,
      ],
    },
    {
      heading: "Üçüncü taraf hizmetler",
      paragraphs: [
        "Google ile giriş, MyAnimeList bağlantısı, AniList verileri ve gömülü YouTube videoları gibi üçüncü taraf hizmetlerin kendi koşulları ve gizlilik politikaları geçerlidir; bunlardan kaynaklanan kesinti veya içerikten sorumlu değiliz.",
      ],
    },
    {
      heading: "Sorumluluğun sınırı",
      paragraphs: [
        "Hizmet \"olduğu gibi\" ve \"mevcut haliyle\" sunulur; kesintisiz veya hatasız çalışacağı garanti edilmez. Kullanıcıların paylaştığı içeriklerden kullanıcılar sorumludur. Yasaların izin verdiği ölçüde, hizmetin kullanımından doğan dolaylı zararlardan sorumlu değiliz; kasıt ve ağır kusur halleri ile tüketici mevzuatından doğan haklarının sınırlandırılamayan kısımları saklıdır.",
      ],
    },
    {
      heading: "Hesabın sonlandırılması",
      paragraphs: [
        `İstediğin an hesabını silme talebinde bulunabilirsin (${E.email}). Şartlara aykırı davranış halinde biz de hesabını askıya alabilir veya kapatabiliriz. Sonlandırmadan sonra, yasal saklama yükümlülükleri dışında verilerin Gizlilik Politikası'ndaki esaslara göre silinir veya anonimleştirilir.`,
      ],
    },
    {
      heading: "Değişiklikler",
      paragraphs: [
        "Bu şartları güncelleyebiliriz. Önemli değişiklikleri sitede duyururuz; değişiklikten sonra hizmeti kullanmaya devam etmen yeni şartları kabul ettiğin anlamına gelir.",
      ],
    },
    {
      heading: "Uygulanacak hukuk ve iletişim",
      paragraphs: [
        "Bu şartlara Türkiye Cumhuriyeti hukuku uygulanır. Tüketici mevzuatından doğan yetki ve başvuru hakların saklıdır.",
        `Sorular için: ${E.email}.`,
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
export const COMMUNITY: LegalDoc = {
  title: "Topluluk Kuralları",
  intro: [
    `${E.siteName}, anime severlerin güvenle sohbet edebildiği bir yer olmalı. Bu kurallar tüm yorum, gönderi, liste, profil ve diğer paylaşımlar için geçerlidir.`,
  ],
  sections: [
    {
      heading: "Saygılı ol",
      items: [
        "Başkalarına hakaret etme, taciz etme, tehdit etme ya da aşağılama. Fikirlere karşı çıkabilirsin; kişilere saldıramazsın.",
        "Irk, etnik köken, din, cinsiyet, cinsel yönelim, engellilik veya benzeri özelliklere dayalı nefret söylemi yasaktır.",
        "Birini hedef alan toplu saldırıları (linç), takip ve baskı kampanyalarını başlatma veya destekleme.",
      ],
    },
    {
      heading: "Güvenlik ve gizlilik",
      items: [
        "Çocukları istismar eden veya cinselleştiren içerik kesinlikle yasaktır; bu içerik tespit edildiğinde hesap kalıcı olarak kapatılır ve yetkili mercilere bildirilir.",
        "Başkalarının kişisel bilgilerini (adres, telefon, kimlik, özel fotoğraf vb.) izinsiz paylaşma.",
        "Kendine zarar vermeyi özendiren içerik paylaşma. Zor bir dönemden geçiyorsan bir yakınından veya yetkili bir kurumdan destek al; acil durumda 112'yi ara.",
        "Yasa dışı faaliyetleri (dolandırıcılık, kimlik avı, zararlı yazılım, korsan içerik bağlantıları vb.) teşvik etme veya bunlara yönlendirme.",
      ],
    },
    {
      heading: "Spoiler ve içerik etiketleri",
      items: [
        "Hikâyeyi açığa çıkaran paylaşımlarda spoiler kutusunu işaretle; başkasının keyfini kaçırma.",
        "18+ içerik yalnızca yetişkinlere yöneliktir. Reşit olmayan bir kullanıcıya bu içeriği göstermeye çalışma; bunu denemek ağır ihlaldir.",
      ],
    },
    {
      heading: "Dürüst ol",
      items: [
        "Başkasını taklit etme; yanıltıcı kimlik veya sahte hesap kullanma.",
        "Spam, tekrarlayan reklam, manipülatif beğeni/puan kampanyaları ve otomatik hesaplar yasaktır.",
        "Telif hakkı ihlali oluşturan içerikleri paylaşma. Hak sahibiysen ve bir ihlal görüyorsan Telif Hakkı ve İçerik Kaldırma Politikası'ndaki usulü kullan.",
      ],
    },
    {
      heading: "Mesajlaşma",
      items: [
        "İstenmeyen mesaj, ısrarlı yazma, taciz ve tehdit yasaktır. Karşı taraf yazmayı bırakmanı istediyse bırak.",
        "Mesajlar şifrelenerek saklanır ve sohbeti yalnızca iki taraf görür; kötüye kullanımı engelleme ve şikâyet yoluyla bildir. Kullanıcıyı engellediğinde sana mesaj gönderemez.",
        "18 yaşından küçük ve yetişkin hesaplar arasında mesajlaşma kapalıdır; bu kuralı aşmaya çalışma.",
      ],
    },
    {
      heading: "Raporlama",
      paragraphs: [
        "Kurallara aykırı bir gönderi, yorum veya profil görürsen içeriğin yanındaki rapor düğmesini kullan. Raporlar moderasyon ekibince incelenir; raporun gizli tutulur.",
      ],
    },
    {
      heading: "Yaptırımlar",
      paragraphs: ["İhlalin ağırlığına ve tekrarına göre şu adımlar uygulanır:"],
      items: [
        "İçeriğin kaldırılması ve uyarı,",
        "Geçici veya süresiz susturma (yeni içerik paylaşamazsın; siteyi gezmeye devam edebilirsin),",
        "Geçici veya kalıcı yasaklama (hesabına erişim kapatılır).",
      ],
      after: [
        `Ağır ihlallerde (ör. çocuk istismarı, gerçek tehdit) basamaklar atlanabilir. Bir kararın hatalı olduğunu düşünüyorsan ${E.email} adresine itiraz edebilirsin.`,
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
export const COOKIES: LegalDoc = {
  title: "Çerez Politikası",
  intro: [
    `${E.siteName}; reklam, analiz veya izleme amaçlı çerez KULLANMAZ. Yalnızca hizmetin çalışması için gerekli çerezleri ve tarayıcı depolamasını kullanırız; bu nedenle ayrıca çerez onayı istenmez.`,
  ],
  sections: [
    {
      heading: "Zorunlu çerezler",
      items: [
        "Oturum çerezi: giriş yaptığında seni tanımak için kullanılır; çıkış yapınca veya süresi dolunca silinir.",
        "Geçici güvenlik çerezleri: Google ile giriş ve geçiş anahtarı doğrulaması sırasında işlemin doğruluğunu denetlemek için kısa süreliğine kullanılır.",
      ],
    },
    {
      heading: "Tarayıcı depolaması",
      paragraphs: ["Cihazında şu tercihleri saklarız (çerez değildir, sunucuya gönderilmez):"],
      items: [
        "Tema tercihin (açık/koyu).",
        "Kayıt sırasında kullandığın davet kodu (kayıt tamamlanana kadar).",
        "Gördüğün sürüm notları ve kapattığın duyuru, güncelleme bildirimi durumu.",
      ],
    },
    {
      heading: "Üçüncü taraf içerik",
      paragraphs: [
        "Resmi bir YouTube videosu oynattığında gömülü oynatıcı, gizlilik geliştirilmiş (youtube-nocookie) modda çalışır; oynatma başladığında Google kendi çerez ve depolamasını kullanabilir. Bu videolar yalnızca sen oynatmayı seçtiğinde yüklenir.",
      ],
    },
    {
      heading: "Çerezleri yönetme",
      paragraphs: [
        "Çerezleri tarayıcı ayarlarından silebilir veya engelleyebilirsin. Zorunlu çerezleri engellersen giriş yapamazsın ve bazı özellikler çalışmaz.",
        `Sorular için: ${E.email}.`,
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
export const COPYRIGHT: LegalDoc = {
  title: "Telif Hakkı ve İçerik Kaldırma Politikası",
  intro: [
    `${E.siteName}, fikri mülkiyet haklarına saygı duyar. Bu politika, 5846 sayılı Fikir ve Sanat Eserleri Kanunu, 5651 sayılı Kanun ve ilgili mevzuat çerçevesinde hak sahiplerinin içerik kaldırma taleplerini nasıl iletebileceğini ve bu taleplerin nasıl ele alındığını açıklar.`,
  ],
  sections: [
    {
      heading: "Hizmetteki konumumuz",
      paragraphs: [
        `${E.siteName}, kullanıcıların paylaştığı içerikler bakımından 5651 sayılı Kanun anlamında yer sağlayıcıdır. Yer sağladığımız içerikleri önceden denetlemekle yükümlü değiliz; ancak hak sahibinin usulüne uygun bildirimi üzerine ilgili içeriği hızla kaldırır veya erişime kapatırız.`,
        "Video içerikleri yalnızca hak sahibi ve hakkı belgeleyen kayıtla eklenen kaynaklardan sunulur; her kaynak kaydında hak sahibi ve belge bilgisi tutulur. Kaynaklar tek tek kapatılabilir.",
      ],
    },
    {
      heading: "Bildirim nasıl yapılır?",
      paragraphs: ["Aşağıdaki Telif Hakkı Bildirim Formu'nu doldurabilir ya da aynı bilgilerle e-posta gönderebilirsin. Etkili bir bildirimde şunlar bulunmalıdır:"],
      items: [
        "Hak sahibinin veya yetkili temsilcisinin adı, soyadı/unvanı ve iletişim bilgileri,",
        "İhlal edildiği iddia edilen eserin tanımı,",
        `İhlal ettiği iddia edilen içeriğin ${E.siteName} üzerindeki tam adresi (bölüm, anime veya gönderi bağlantısı; video kaynağı ise video adresi),`,
        "Bildirimin iyi niyetle yapıldığına ve içeriğin hak sahibi veya yasa tarafından yetkilendirilmediğine dair beyan,",
        "Bildirimdeki bilgilerin doğru olduğuna ve bildirimi yapanın hak sahibi ya da onun adına hareket etmeye yetkili olduğuna dair beyan.",
      ],
      after: [`E-posta ile bildirim: ${E.email}.`],
    },
    {
      heading: "Talebin işlenmesi",
      items: [
        "Eksiksiz bildirimler ekibimiz tarafından incelenir; usulüne uygun bildirimler 48 saat içinde sonuçlandırılır.",
        "Talep kabul edilirse ilgili içerik/kaynak katalogdan kaldırılır veya erişime kapatılır. Kaldırılan kayıt silinmez, kaldırma bilgisiyle birlikte arşivde tutulur.",
        "Kaldırılan içerik, hak sahibinin onayı veya yetkili bir mercinin kararı olmadan otomatik olarak geri eklenmez.",
        "Bir video kaynağı kaldırıldığında, bölüm için yedek bir lisanslı kaynak varsa ona geçilir; yoksa bölüm yayından çıkar.",
      ],
    },
    {
      heading: "İtiraz",
      paragraphs: [
        `İçeriğinin hatalı veya haksız yere kaldırıldığını düşünen kullanıcı, gerekçesini ve gerekiyorsa hakkını gösteren belgeleri ${E.email} adresine iletebilir. İtiraz, bildirimi yapan hak sahibine iletilir; içerik yalnızca hak sahibinin onayıyla veya yetkili merciin kararıyla geri yüklenir.`,
      ],
    },
    {
      heading: "Tekrarlayan ihlaller",
      paragraphs: [
        "Telif hakkını tekrar tekrar ihlal ettiği tespit edilen hesaplar uyarılır, kısıtlanır veya kalıcı olarak yasaklanabilir.",
      ],
    },
    {
      heading: "Kötü niyetli bildirimler",
      paragraphs: [
        "Gerçeğe aykırı, kötü niyetli veya haksız bildirimler hukuki sorumluluk doğurabilir. Bildirim yapmadan önce hak sahibi olduğundan ve içeriğin izinsiz kullanıldığından emin ol.",
      ],
    },
  ],
};
