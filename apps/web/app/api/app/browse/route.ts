import { NextResponse } from "next/server";
import { parseBrowseFilters } from "@serialanime/shared";
import { appContext, appHeaders } from "@/lib/app/session";
import { browseAnime } from "@/lib/catalog/catalog";

export const dynamic = "force-dynamic";

/** Katalog listesi. Süzgeçler web ile aynı doğrulayıcıdan (`parseBrowseFilters`) geçer. */
export async function GET(request: Request) {
  const { viewer } = await appContext(request);
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = parseBrowseFilters(params, new Date().getFullYear());

  const page = await browseAnime(viewer, filters).catch(() => ({ items: [], hasMore: false }));
  return NextResponse.json(
    { ...page, page: filters.page, filters },
    { headers: appHeaders() },
  );
}
