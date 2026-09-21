import { NextResponse } from "next/server";
import { getVersionInfo } from "@/lib/version";

// Her istekte taze cevap: istemci bununla kendi build kimliğini karşılaştırır.
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(getVersionInfo(), {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
