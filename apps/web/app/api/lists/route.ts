import {
  LISTS_PER_USER_MAX,
  LIST_DESCRIPTION_MAX,
  isListVisibility,
  validateListName,
  validateOptionalText,
} from "@serialanime/shared";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { countMyLists, createList, listMyLists } from "@/lib/library/lists";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

/** Kullanıcının listeleri. `?animeId=` verilirse her listede o anime var mı da döner ("Listeye ekle" penceresi için). */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const raw = new URL(request.url).searchParams.get("animeId");
  const animeId = raw === null ? undefined : parsePositiveInt(raw);
  if (animeId === null) return jsonError("invalid_query", 400);

  return jsonOk({ lists: await listMyLists(user.id, animeId) });
}

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "lists");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body || typeof body.name !== "string") return jsonError("invalid_body", 400);

  const name = validateListName(body.name);
  if (!name.ok) return jsonError(`list_name_${name.error}`, 400);

  const description = validateOptionalText(typeof body.description === "string" ? body.description : "", LIST_DESCRIPTION_MAX);
  if (!description.ok) return jsonError("list_description_too_long", 400);

  const visibility = body.visibility === undefined ? "private" : body.visibility;
  if (!isListVisibility(visibility)) return jsonError("invalid_visibility", 400);

  if ((await countMyLists(user.id)) >= LISTS_PER_USER_MAX) return jsonError("too_many_lists", 409);

  const created = await createList(user.id, { name: name.value, description: description.value, visibility });
  return jsonOk({ id: created.id, name: created.name }, 201);
}

