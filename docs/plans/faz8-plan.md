# Faz 8 — Sertleştirme: plan ve durum

Çıkış kriteri: kritik bulgu 0; bütçeler yeşil.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| Güvenlik başlıkları (HSTS, nosniff, frame, referrer, permissions) | 🟡 | Faz 0'dan |
| CSP: rapor-only + `/api/csp-report` + `CSP_ENFORCE` anahtarı | 🟡 | ADR 0015; log temizlenince zorlayıcıya alınır |
| CSP: nonce'lu sıkı sürüm | ⬜ | Dinamik render maliyeti; ayrı karar |
| Anonim hata bildirimi için genel saatlik tavan | 🟡 | Turnstile hâlâ açık madde |
| Yasal metinler (DMCA politikası, Gizlilik, Şartlar, Topluluk Kuralları) | ⬜ | Avukat incelemesi gerekli — bilinçli olarak yazılmadı |
| Masaüstü HLS için hls.js | ⬜ | Bağımlılık + lockfile commit'i gerekir |
| Yük testi | ⬜ | |
| a11y denetimi (kaydırma, odak, ekran okuyucu) | ⬜ | Oynatıcı kontrolleri etiketli; tarayıcıda doğrulanmadı |
| SEO / sosyal kartlar denetimi, Lighthouse bütçeleri | ⬜ | |
| Playwright e2e (rol matrisi, yaptırım, `FOUNDER_EMAIL`) | ⬜ | |
| Güvenlik incelemesi (bağımsız) | ⬜ | |
