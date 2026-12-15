import { SITE_URL } from "@/lib/core/site";

/**
 * E-posta gönderimi (Resend REST API) ve şablonlar.
 *
 * Tüm işlemsel e-postalar aynı sade HTML iskeletini kullanır: koyu/açık uyumlu, tek kolon,
 * 600 px genişlik, satır içi stiller (e-posta istemcileri <style> desteklemez). Düz metin
 * sürümü de gönderilir; HTML desteklemeyen istemciler boş e-posta almaz.
 *
 * Yerelde `RESEND_API_KEY` yoksa içerik konsola yazılır (doğrulama bağlantıları geliştirmede
 * kullanılabilir). Production'da anahtar yoksa HATA verir: doğrulama e-postası sessizce
 * kaybolmamalı.
 */

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

const BRAND_BG = "#0b0c10";
const CARD_BG = "#16171d";
const TEXT = "#f4f4f5";
const MUTED = "#a1a1aa";
const ACCENT = "#a78bfa";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface EmailLayout {
  /** Önizleme satırı (gelen kutusunda başlığın yanında görünür). */
  preheader: string;
  heading: string;
  /** Paragraflar; düz metin olarak kaçırılır. */
  paragraphs: string[];
  action?: { label: string; url: string };
  /** Büyük tek kullanımlık kod (OTP). */
  code?: string;
  note?: string;
}

/** Şablonun ortak HTML iskeleti. */
export function renderEmail(layout: EmailLayout): string {
  const paragraphs = layout.paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${TEXT};mso-line-height-rule:exactly;">${escapeHtml(paragraph)}</p>`,
    )
    .join("");

  const action = layout.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px;">
         <tr><td style="border-radius:12px;background:${ACCENT};">
           <a href="${escapeHtml(layout.action.url)}" target="_blank" rel="noopener"
              style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#0b0c10;text-decoration:none;border-radius:12px;">${escapeHtml(layout.action.label)}</a>
         </td></tr>
       </table>
       <p style="margin:0 0 14px;font-size:12px;line-height:1.5;color:${MUTED};word-break:break-all;">Düğme çalışmazsa bu adresi tarayıcına yapıştır:<br><a href="${escapeHtml(layout.action.url)}" style="color:${MUTED};">${escapeHtml(layout.action.url)}</a></p>`
    : "";

  const code = layout.code
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">
         <tr><td align="center" style="background:#0b0c10;border:1px solid #2a2b33;border-radius:14px;padding:18px 12px;">
           <span style="font-family:'SFMono-Regular',Consolas,monospace;font-size:34px;font-weight:800;letter-spacing:10px;color:${TEXT};">${escapeHtml(layout.code)}</span>
         </td></tr>
       </table>`
    : "";

  const note = layout.note
    ? `<p style="margin:18px 0 0;padding-top:16px;border-top:1px solid #26272f;font-size:12px;line-height:1.6;color:${MUTED};">${escapeHtml(layout.note)}</p>`
    : "";

  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="dark light">
  <title>SerialAnime</title>
</head>
<body style="margin:0;padding:0;background:${BRAND_BG};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(layout.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND_BG};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:0 4px 18px;">
              <a href="${escapeHtml(SITE_URL)}" style="text-decoration:none;color:${TEXT};font-size:17px;font-weight:800;letter-spacing:-0.02em;">Serial<span style="color:${ACCENT};">Anime</span></a>
            </td>
          </tr>
          <tr>
            <td style="background:${CARD_BG};border:1px solid #26272f;border-radius:18px;padding:28px 24px;">
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${TEXT};">${escapeHtml(layout.heading)}</h1>
              ${paragraphs}
              ${code}
              ${action}
              ${note}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 6px 0;font-size:11px;line-height:1.6;color:${MUTED};text-align:center;">
              Bu e-posta SerialAnime hesabınla ilgili bir işlem için gönderildi. Bunu sen başlatmadıysan yok sayabilirsin.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const OTP_SUBJECTS: Record<string, string> = {
  "forget-password": "SerialAnime şifre sıfırlama kodun",
  "email-verification": "SerialAnime e-posta doğrulama kodun",
  "sign-in": "SerialAnime giriş kodun",
  "change-email": "SerialAnime e-posta değiştirme kodun",
};

/** Hazır işlemsel e-posta şablonları. */
export const emailTemplates = {
  verifyEmail({ url }: { url: string }): Omit<EmailMessage, "to"> {
    return {
      subject: "SerialAnime e-posta adresini doğrula",
      text: `E-posta adresini doğrulamak için:\n\n${url}\n\nBu işlemi sen başlatmadıysan bu e-postayı yok sayabilirsin.`,
      html: renderEmail({
        preheader: "E-posta adresini doğrula ve anime günlüğüne başla.",
        heading: "E-posta adresini doğrula",
        paragraphs: [
          "SerialAnime hesabını kullanmaya başlamak için adresini doğrula.",
          "Bağlantı bir süre sonra geçersiz olur. Gerekirse giriş ekranından yeni bir doğrulama e-postası isteyebilirsin.",
        ],
        action: { label: "Adresimi doğrula", url },
        note: "Bu işlemi sen başlatmadıysan bu e-postayı yok sayabilirsin.",
      }),
    };
  },

  resetPassword({ url }: { url: string }): Omit<EmailMessage, "to"> {
    return {
      subject: "SerialAnime şifreni sıfırla",
      text: `Şifreni sıfırlamak için bu bağlantıyı aç:\n\n${url}\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.`,
      html: renderEmail({
        preheader: "Şifreni sıfırlamak için bağlantın hazır.",
        heading: "Şifreni sıfırla",
        paragraphs: [
          "Hesabın için şifre sıfırlama isteği aldık. Yeni şifreni belirlemek için aşağıdaki düğmeye dokun.",
          "Bağlantı kısa süre sonra geçersiz olur ve yalnızca bir kez kullanılabilir.",
        ],
        action: { label: "Yeni şifre belirle", url },
        note: "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.",
      }),
    };
  },

  changeEmail({ newEmail, url }: { newEmail: string; url: string }): Omit<EmailMessage, "to"> {
    return {
      subject: "SerialAnime e-posta değişikliğini onayla",
      text: `Hesabının e-posta adresini ${newEmail} olarak değiştirme isteği aldık. Onaylamak için:\n\n${url}\n\nBu isteği sen yapmadıysan bağlantıya tıklama ve şifreni hemen değiştir.`,
      html: renderEmail({
        preheader: `E-posta değişikliğini onayla: ${newEmail}`,
        heading: "E-posta değişikliğini onayla",
        paragraphs: [
          `Hesabının e-posta adresini ${newEmail} olarak değiştirme isteği aldık.`,
          "Onayladıktan sonra yeni adresine bir doğrulama mesajı daha göndereceğiz.",
        ],
        action: { label: "Değişikliği onayla", url },
        note: "Bu isteği sen yapmadıysan bağlantıya tıklama ve şifreni hemen değiştir.",
      }),
    };
  },

  otp({ otp, minutes = 5, purpose }: { otp: string; minutes?: number; purpose: string }): Omit<EmailMessage, "to"> {
    const heading =
      purpose === "forget-password"
        ? "Şifre sıfırlama kodun"
        : purpose === "change-email"
          ? "E-posta değiştirme kodun"
          : purpose === "sign-in"
            ? "Giriş kodun"
            : "Doğrulama kodun";
    return {
      subject: OTP_SUBJECTS[purpose] ?? "SerialAnime doğrulama kodun",
      text: `${heading}: ${otp}\n\nKod ${minutes} dakika geçerlidir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.`,
      html: renderEmail({
        preheader: `${heading}: ${otp} (${minutes} dakika geçerli)`,
        heading,
        paragraphs: [
          "Aşağıdaki kodu uygulamadaki alana yaz. Kodu kimseyle paylaşma; SerialAnime çalışanları asla istemez.",
        ],
        code: otp,
        note: `Kod ${minutes} dakika geçerlidir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.`,
      }),
    };
  },
};

export async function sendEmail({ to, subject, text, html }: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("E-posta gönderimi yapılandırılmamış (RESEND_API_KEY / EMAIL_FROM).");
    }
    console.info(`[e-posta:geliştirme] ${to} — ${subject}\n${text}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text, ...(html ? { html } : {}) }),
  });

  if (!response.ok) {
    throw new Error(`E-posta gönderilemedi (HTTP ${response.status}).`);
  }
}
