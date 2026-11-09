# ADR 0018 — Uçtan uca şifreli mesajlaşma, sürüm 1

- Durum: kabul edildi (uygulama build/çalıştırılarak doğrulanmadı; kriptografi modülü Node'da gerçek X25519/AES-GCM ile test edildi)
- Tarih: 2026-11-08
- Not: ADR 0003/0008'deki "denetlenmiş Signal kütüphanesi" hedefini ERTELER, kaldırmaz.

## Bağlam
ADR 0003/0008, DM'in yalnızca uçtan uca şifreli sunulmasını ve düz metin DM'in geçici çözüm olarak bile verilmemesini şart koşar. Denetlenmiş
bir Signal protokolü kütüphanesi (libsignal) tarayıcıda resmî olarak kullanılamıyor; GPL lisanslı TS portları uygun değil; ek bağımlılıkları bu ortamda
kurup doğrulamak mümkün değil. Proje sahibi, şifreli mesajlaşmanın şimdi eklenmesini istedi.

## Karar
Harici bağımlılık olmadan, tarayıcının/Node'un yerleşik WebCrypto'suyla (X25519, HKDF-SHA256, AES-256-GCM) cihaz başına anahtarlı bir zarf şeması:
`packages/shared/src/e2ee-v1.ts`. Ayrıntılı tasarım ve sınırlar o dosyanın başlığındadır. Özet:
- Her cihazın uzun ömürlü X25519 anahtar çifti vardır; özel anahtar çıkarılamaz (non-extractable) `CryptoKey` olarak IndexedDB'de durur, sunucuya gitmez.
- Mesaj, rastgele içerik anahtarıyla bir kez şifrelenir; anahtar alıcının TÜM cihazları ve gönderenin kendi cihazları için ayrı ayrı sarmalanır
  (HPKE-Auth benzeri: DH(geçici,hedef) ‖ DH(gönderen,hedef)). İkinci DH gönderen kimliğini doğrular; sunucu başkası adına mesaj üretemez
  (testlerle doğrulandı). Konuşma, gönderen cihaz ve nonce AAD'ye bağlıdır.
- Sunucu yalnızca şifreli zarfı, cihaz açık anahtarlarını ve üstveriyi (kim/kime/ne zaman) saklar. Zarf biçimi ve cihaz sahipliği gönderimde doğrulanır.
- Kullanıcıya "güvenlik kodu" gösterilir (iki tarafın cihaz anahtarlarından türetilir); anahtar değişimi (kötü niyetli sunucu) ancak bu kodun
  karşılaştırılmasıyla fark edilir.

## Bilinen sınırlar (kullanıcıya da söylenir)
- İLERİ GİZLİLİK YOK, ihlal sonrası iyileşme YOK: bir cihazın özel anahtarı ele geçerse o cihaza gönderilmiş geçmiş mesajlar çözülebilir.
- Yeni cihaz, eklenmeden önceki mesajları çözemez; anahtar yedeği yoktur (anahtar kaybı = geçmiş kaybı).
- Bağımsız kriptografi denetiminden GEÇMEMİŞTİR. Hassas kullanım öncesi bir denetim şarttır. Zarf `v` alanı sürümlüdür: Signal/MLS'ye geçiş mümkündür.
- Mesaj içeriği moderasyonu yapılamaz. Önlem: engelleme, istek (onay) akışı, bekleyen istekte en fazla 3 mesaj, dakikada 30 mesaj sınırı,
  kill-switch (`messages_enabled`) ve ÇOCUK GÜVENLİĞİ kuralı: 18 yaş altı ile yetişkin hesaplar arasında DM yok (`directMessagePermission`).
- Gerçek zamanlı değil: açık sohbet 4 sn'de bir yoklanır (WebSocket/Worker ileride).
- Bildirim yok: okunmamış sayısı gelen kutusunda görünür.

## Veritabanı
`devices.identityKeyPublic` ham X25519 açık anahtarını tutar; X3DH alanları (imzalı ön anahtar) migration 0006 ile boş bırakılabilir hale getirildi,
`one_time_prekeys` kullanılmaz. `messages.ciphertext` yalnızca şifreli zarf içerir; düz metin sütunu YOKTUR.
