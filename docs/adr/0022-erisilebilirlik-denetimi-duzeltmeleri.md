# ADR 0022 — Erişilebilirlik denetimi: h1, zaman damgası ve 16 px tabanı

- Durum: kabul edildi
- Tarih: 2026-11-21
- Faz: erişilebilirlik / kalite (talimat §19, §22)
- İlgili: ADR 0019, ADR 0020, ADR 0021

## Denetim

24 yol × 4 genişlik (320 / 390 / 768 / 1440) tarandı: yatay taşma, konsol ve `pageerror`,
ada'sız `a`/`button`, 16 px altı form alanı, `alt`'sız `img`, `h1` sayısı, etiketsiz alan,
HTTP ≥ 400. İlk turda 96 kombinasyonun 30'unda bulgu çıktı; hepsi üç köke indi.

Taşma, konsol hatası, `alt` ve etiket eksiği **hiçbir** genişlikte yoktu. Bu yüzden bu ADR
yalnızca gerçekten ölçülen üç sorunu kapsıyor; kontrast ve klavye sırası bu taramada
ölçülmedi (ayrı iş).

## Sorun 1 — Girişsiz profilde `h1` yoktu

`/profil` girişsiz ziyaretçiye `SignedOutCard` gösteriyordu; kartın başlığı `h2`. Sayfada
hiç `h1` yoktu. `/market` ve `/tv` de oturumsuzken bu sayfaya/dönüş sayfasına yönlendiği
için aynı boşlukla görünüyordu.

**Karar:** Girişsiz dal `PageHeader` ile açılır (`h1` = "Profil"); kart başlığı `h2` olarak
kalır, yani tek `h1` ve doğru sıra. Oturumlu dalda `ProfileHero` zaten kullanıcı adını `h1`
olarak çiziyor, orada değişiklik yok.

## Sorun 2 — Toplulukta adsız bağlantılar

`PostCard` zaman damgası bağlantısı, sunucu ile istemci saati kaymasın diye metni yalnızca
hidrasyondan sonra basıyordu (`isClient ? relativeTimeTr(...) : ""`). Sonuç: sunucu HTML'inde
`<a href="/topluluk/gonderi/…"></a>` — ekran okuyucu için adsız bağlantı, arama motoru için
boş bağlantı; ayrıca zaman yalnızca istemcide görünüyordu.

**Karar:** Bağlantı artık her zaman erişilebilir ad taşır: `aria-label` sabit biçimlenmiş
tarihten gelir (`Intl.DateTimeFormat("tr-TR", … timeZone: "UTC")`, sunucu ve istemcide aynı
metin). Görünen metin `<time dateTime>` içinde kaldı ve istemcide göreli biçime dönüyor;
hidrasyon uyuşmazlığı yok.

Aynı kartta avatar bağlantısı `aria-hidden` + `tabIndex={-1}` idi: klavye için doğru, ama
adsız. Ad bağlantısı hemen yanında olduğu için klavye sırası ikilenmesin diye odak dışı
kaldı; buna karşılık `aria-label` ("… profili") aldı.

## Sorun 3 — 16 px altı form alanları

`globals.css` tabanı 16 px'ti ama `min-width: 640px` üstünde 15 px'e düşürüyordu; katalog
süzgeçleri de sınıfla `sm:text-sm` (14 px) uyguluyordu. iOS Safari 16 px altındaki alana
odaklanınca sayfayı zoom'lar ve bu kural tableti (768 px) da kapsar.

**Karar:** Taban kural her genişlikte 1rem; katalogdaki `sm:text-sm` kaldırıldı. Ölçüm:
denetimde 16 px altı alan kalmadı; form alanlarının yüksekliği (`h-10`) ve süzgeç çubuğunun
tek satır düzeni değişmedi.

## Sonuç

Aynı denetim ikinci turda 96 kombinasyonun tamamında temiz: taşma 0, adsız bağlantı 0,
16 px altı alan 0, `alt`'sız görsel 0, `h1` sayısı her sayfada 1, konsol hatası 0.
`tsc`, ESLint, `next build` temiz; Playwright 44 geçti, 1 atlandı.
