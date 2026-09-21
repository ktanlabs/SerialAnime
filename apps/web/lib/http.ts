import { NextResponse } from "next/server";

/** Tutarlı hata gövdesi: `{ error: "kod" }`. İstemci kodu Türkçe metne çevirir. */
export function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export function jsonOk<T>(body: T, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => null);
  return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

/** "12" → 12; sayı olmayan, tam sayı olmayan ya da aralık dışı ise null. */
export function parsePositiveInt(value: unknown, max = 2_147_483_647): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= max ? n : null;
}
