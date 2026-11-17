import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { isLibraryFilter, listLibrary } from "@/lib/library/library";

export const dynamic = "force-dynamic";

/** Kütüphane listesi. Süzgeç değeri web ile aynı izin listesinden geçer. */
export async function GET(request: Request) {
  const { user, viewer } = await appContext(request);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: appHeaders() });
  }

  const raw = new URL(request.url).searchParams.get("filter") ?? "all";
  const filter = isLibraryFilter(raw) ? raw : "all";
  const items = await listLibrary(user.id, viewer, filter).catch(() => []);

  return NextResponse.json({ filter, items }, { headers: appHeaders() });
}
