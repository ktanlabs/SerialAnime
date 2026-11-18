import { NextResponse } from "next/server";
import { startPairing } from "@/lib/auth/pairing";

export const dynamic = "force-dynamic";

/**
 * TV tarafı eşleştirme başlatır: tek kullanımlık anahtar + elle girilebilir 6 haneli kod.
 * Anahtar yalnızca bu yanıtta ve QR'da görünür; veritabanında SHA-256 özeti saklanır.
 */
export async function POST(request: Request) {
  const label = request.headers.get("user-agent")?.slice(0, 80) ?? null;
  const started = await startPairing(label).catch(() => null);
  if (!started) {
    return NextResponse.json({ error: "start_failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    {
      secret: started.secret,
      userCode: started.userCode,
      expiresAt: started.expiresAt.toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
