import {
  LIST_DESCRIPTION_MAX,
  isListVisibility,
  validateListName,
  validateOptionalText,
} from "@serialanime/shared";
import { db, eq, schema, sql } from "@serialanime/db";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { canViewList, getListRow } from "@/lib/library/lists";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ listId: string }>;
}

/** Var olmayan liste ile başkasının özel listesi AYNI cevabı (404) alır: varlığı sızdırılmaz. */
export async function GET(request: Request, context: Context) {
  const listId = parsePositiveInt((await context.params).listId);
  if (listId === null) return jsonError("invalid_list", 400);

  const user = await sessionUserFromHeaders(request.headers);
  const list = await getListRow(listId);
  if (!list || !canViewList(list, user?.id ?? null)) return jsonError("not_found", 404);

  return jsonOk({
    id: list.id,
    name: list.name,
    description: list.description,
    visibility: list.visibility,
    mine: list.userId === user?.id,
  });
}

export async function PATCH(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "lists");
  if (block) return jsonError(block, 403);

  const listId = parsePositiveInt((await context.params).listId);
  if (listId === null) return jsonError("invalid_list", 400);

  const list = await getListRow(listId);
  if (!list || list.userId !== user.id) return jsonError("not_found", 404);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const changes: { name?: string; description?: string | null; visibility?: string } = {};

  if ("name" in body) {
    if (typeof body.name !== "string") return jsonError("invalid_body", 400);
    const name = validateListName(body.name);
    if (!name.ok) return jsonError(`list_name_${name.error}`, 400);
    changes.name = name.value;
  }
  if ("description" in body) {
    if (typeof body.description !== "string" && body.description !== null) return jsonError("invalid_body", 400);
    const description = validateOptionalText(body.description ?? "", LIST_DESCRIPTION_MAX);
    if (!description.ok) return jsonError("list_description_too_long", 400);
    changes.description = description.value;
  }
  if ("visibility" in body) {
    if (!isListVisibility(body.visibility)) return jsonError("invalid_visibility", 400);
    changes.visibility = body.visibility;
  }

  if (Object.keys(changes).length > 0) {
    await db
      .update(schema.customList)
      .set({ ...changes, updatedAt: sql`now()` })
      .where(eq(schema.customList.id, listId));
  }
  return jsonOk({ ok: true });
}

export async function DELETE(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "lists");
  if (block) return jsonError(block, 403);

  const listId = parsePositiveInt((await context.params).listId);
  if (listId === null) return jsonError("invalid_list", 400);

  const list = await getListRow(listId);
  if (!list || list.userId !== user.id) return jsonError("not_found", 404);

  await db.delete(schema.customList).where(eq(schema.customList.id, listId));
  return jsonOk({ ok: true });
}
