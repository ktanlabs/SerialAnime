# ADR 0023 — Metin kontrastı: birincil renk ve soluk katmanlar

- Durum: kabul edildi
- Tarih: 2026-11-21
- Faz: erişilebilirlik (talimat §19)
- İlgili: ADR 0020, ADR 0022

## Ölçüm

`shots/design/contrast.mjs` üç temada (açık, koyu, AMOLED) sekiz sayfayı 390 ve 1440 px'te
tarar: her metin düğümü için efektif arka planı (saydam katmanlar alttan birleştirilerek)
hesaplar, WCAG 2.2 AA eşiğiyle karşılaştırır (normal metin 4.5, ≥ 24 px ya da ≥ 18.66 px
kalın metin 3.0). Renkler `oklch()` olarak hesaplandığı için ayrıştırma yerine 1 piksellik
tuvale boyanıp sRGB okunur.

İlk tur: açık temada 34, koyu ve AMOLED'de 20 düşük kontrastlı metin.

## Bulgular ve kararlar

**1. Birincil renk metin olarak eşiğin altındaydı.** `--primary` açık temada
`oklch(0.555 0.19 250)` idi: seçili süzgeç çipinde (`bg-accent-soft`) **4.11**, "Anime"
kelime işaretinde beyaz zeminde **4.43**. Ölçümle denendi: `0.52` → accent-soft üzerinde
**4.73**, sayfa zemininde **5.12**, düğme zemininde beyaz metin **5.40**. Değer `0.52`ye,
hover tonu `0.47`ye çekildi. Koyu tema zaten eşiğin üstündeydi, dokunulmadı.

**2. Soluk katmanlar.** "İlk bölüm"/"Son bölüm" yer tutucuları `text-muted-foreground/70`
ile **3.09** veriyordu; opak `muted-foreground` kullanıldı (≈ 5.5). Oynatıcı yükleme
katmanındaki `text-white/45` küçük yazı siyah zemin üzerinde **4.43**'tü; `text-white/60`
(≈ 7.4) yapıldı. Aynı desen menü alt bilgisinde de düzeltildi.

## Ölçülemeyen: afiş üzerindeki metin

Ana sayfa vitrinindeki başlık ve künye bir `<img>` ve `gradient-veil` katmanı üzerinde
durur; arka planı tek renk olmadığı için oran hesaplanamaz (betik bu öğeleri "gradyan"
diye atlar). Görsel kontrol: 390 ve 1440 px'te başlık, künye ve özet perde sayesinde
okunuyor. Bu bir ölçüm değil, gözle doğrulamadır — afişler değişirse tekrar bakılmalı.

## Sonuç

İkinci tur: açık temada kalan tek bulgu afiş üzerindeki 4 metin (ölçülemez), koyu ve
AMOLED'de aynı. Yani ölçülebilen tüm metinler AA eşiğinin üstünde.

## Sınırlama

Odak göstergesi taraması (`Tab` ile 18 durak) her durakte `outline` ve `box-shadow`
değerlerini kaydetti; `buttonVariants` halkası `focus-visible:ring-3` ile geliyor. Odak
halkasının *kendi* kontrastı (3:1) ölçülmedi; ayrı iş.
