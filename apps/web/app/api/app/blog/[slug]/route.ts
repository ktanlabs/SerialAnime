import { NextResponse } from "next/server";
import { appHeaders } from "@/lib/app/session";
import { getPublishedPost } from "@/lib/content/blog";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ slug: string }>;
}

/** Tek yazı: yalnızca yayınlanmış ve yayın zamanı gelmiş kayıtlar döner. */
export async function GET(_request: Request, context: Context) {
  const { slug } = await context.params;
  const post = await getPublishedPost(slug).catch(() => null);
  if (!post) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: appHeaders() });
  }
  return NextResponse.json({ post }, { headers: appHeaders() });
}
