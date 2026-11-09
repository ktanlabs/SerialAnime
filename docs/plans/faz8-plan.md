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
| Masaüstü HLS için hls.js (yalnızca gerektiğinde dinamik yüklenir) | 🟡 | `pnpm-lock.yaml` güncellenmedi: Vercel/CI `--no-frozen-lockfile`; Codespaces'te `pnpm install` sonrası kilit dosyasını commit et ve `--frozen-lockfile`'a dön |
| Yük testi | ⬜ | |
| a11y: temeller (içeriğe geç, `lang="tr"`, odak halkası, azaltılmış hareket, etiketli oynatıcı/form kontrolleri) | ✅ | Faz 0'dan beri var |
| a11y: ekran okuyucu ve klavye ile elle denetim, renk karşıtlığı ölçümü | ⬜ | Tarayıcıda yapılmalı |
| Lighthouse bütçeleri (haftalık, `warn` düzeyi; `.github/workflows/lighthouse.yml`) | 🟡 | `SITE_URL` Actions değişkeni tanımlanınca çalışır; çalıştırılmadı |
| SEO: `/anime` sitemap'te | 🟡 | Sosyal kart denetimi ⬜ |
| Playwright e2e (rol matrisi, yaptırım, `FOUNDER_EMAIL`) | ⬜ | |
| Güvenlik incelemesi (bağımsız) | ⬜ | |
