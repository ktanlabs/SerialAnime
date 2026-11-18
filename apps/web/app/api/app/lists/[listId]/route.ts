import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { parsePositiveInt } from "@/lib/core/http";
import { canViewList, getListItems, getListRow, getUsername } from "@/lib/library/lists";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ listId: string }>;
}

/**
 * Listenin native görünümü: künye + sahibi + öğeler. Web sayfası bunları sunucu bileşeninde
 * okur; uygulama için tek istekte dönen bu uç eklendi. Özel listenin varlığı sızdırılmaz (404).
 */
export async function GET(request: Request, context: Context) {
  const listId = parsePositiveInt((await context.params).listId);
  if (listId === null) {
    return NextResponse.json({ error: "invalid_list" }, { status: 400, headers: appHeaders() });
  }

  const { user, viewer } = await appContext(request);
  const list = await getListRow(listId);
  if (!list || !canViewList(list, user?.id ?? null)) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: appHeaders() });
  }

  const mine = list.userId === user?.id;
  const [items, ownerUsername] = await Promise.all([
    getListItems(list.id, viewer),
    mine ? Promise.resolve(user?.username ?? null) : getUsername(list.userId).catch(() => null),
  ]);

  return NextResponse.json(
    {
      id: list.id,
      name: list.name,
      description: list.description,
      visibility: list.visibility,
      mine,
      ownerUsername,
      items,
    },
    { headers: appHeaders() },
  );
}
