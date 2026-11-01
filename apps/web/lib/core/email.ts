
interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * E-posta gönderimi (Resend REST API). Yerelde anahtar yoksa içerik konsola yazılır, böylece
 * doğrulama/sıfırlama bağlantıları geliştirme sırasında kullanılabilir.
 * Production'da anahtar yoksa HATA verir: doğrulama e-postası sessizce kaybolmamalı.
 */
export async function sendEmail({ to, subject, text }: EmailMessage): Promise<void> {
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
    body: JSON.stringify({ from, to, subject, text }),
  });

  if (!response.ok) {
    throw new Error(`E-posta gönderilemedi (HTTP ${response.status}).`);
  }
}
