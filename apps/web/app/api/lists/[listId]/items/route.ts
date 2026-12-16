import { LIST_NOTE_MAX, validateOptionalText } from "@serialanime/shared";
import { findViewableAnime } from "@/lib/catalog/catalog";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { addListItem, getListRow, removeListItem, reorderListItems, updateListItemNote } from "@/lib/library/lists";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ listId: string }>;
}

async function ownedList(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return { error: jsonError("unauthorized", 401) } as const;
  const block = interactionBlock(user, "lists");
  if (block) return { error: jsonError(block, 403) } as const;

  const listId = parsePositiveInt((await context.params).listId);
  if (listId === null) return { error: jsonError("invalid_list", 400) } as const;

  const list = await getListRow(listId);
  if (!list || list.userId !== user.id) return { error: jsonError("not_found", 404) } as const;

  return { user, listId } as const;
}

/** Listeye anime ekler. Anime, izleyici için görünür olmalı (18+ kuralı). */
export async function POST(request: Request, context: Context) {
  const owned = await ownedList(request, context);
  if ("error" in owned) return owned.error;

  const body = await readJsonObject(request);
  const animeId = body ? parsePositiveInt(body.animeId) : null;
  if (!body || animeId === null) return jsonError("invalid_body", 400);

  const note = validateOptionalText(typeof body.note === "string" ? body.note : "", LIST_NOTE_MAX);
  if (!note.ok) return jsonError("note_too_long", 400);

  if (!(await findViewableAnime(owned.user.viewer, animeId))) return jsonError("not_found", 404);

  const result = await addListItem(owned.listId, animeId, note.value);
  if (!result.ok) return jsonError(result.error, 409);
  return jsonOk({ ok: true }, 201);
}

/** Öğe notu: gövde `{ animeId, note }` — boş not, notu siler. */
export async function PATCH(request: Request, context: Context) {
  const owned = await ownedList(request, context);
  if ("error" in owned) return owned.error;

  const body = await readJsonObject(request);
  const animeId = body ? parsePositiveInt(body.animeId) : null;
  if (!body || animeId === null) return jsonError("invalid_body", 400);

  const note = validateOptionalText(typeof body.note === "string" ? body.note : "", LIST_NOTE_MAX);
  if (!note.ok) return jsonError("note_too_long", 400);

  return (await updateListItemNote(owned.listId, animeId, note.value)) ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}

export async function DELETE(request: Request, context: Context) {
  const owned = await ownedList(request, context);
  if ("error" in owned) return owned.error;

  const animeId = parsePositiveInt(new URL(request.url).searchParams.get("animeId"));
  if (animeId === null) return jsonError("invalid_query", 400);

  return (await removeListItem(owned.listId, animeId)) ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}

/** Yeniden sıralama: gövde `{ order: [animeId, ...] }` — mevcut öğelerin TAM bir permütasyonu olmalı. */
export async function PUT(request: Request, context: Context) {
  const owned = await ownedList(request, context);
  if ("error" in owned) return owned.error;

  const body = await readJsonObject(request);
  const order = body?.order;
  if (!Array.isArray(order) || !order.every((id) => typeof id === "number" && Number.isInteger(id))) {
    return jsonError("invalid_body", 400);
  }

  return (await reorderListItems(owned.listId, order as number[], owned.user.viewer)) ? jsonOk({ ok: true }) : jsonError("invalid_order", 409);
}
