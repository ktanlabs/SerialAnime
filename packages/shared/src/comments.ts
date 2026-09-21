import { fail, ok, type Result } from "./result";

export const COMMENT_MAX_LENGTH = 2000;
/** En derin yanıt seviyesi (0 = ana yorum). Daha derin yanıtlar bu seviyeye düzleştirilir. */
export const COMMENT_MAX_DEPTH = 2;

export type CommentBodyError = "empty" | "too_long";

export const COMMENT_BODY_ERROR_MESSAGES: Record<CommentBodyError, string> = {
  empty: "Yorum boş olamaz.",
  too_long: `Yorum en fazla ${COMMENT_MAX_LENGTH} karakter olabilir.`,
};

/** Yorum metnini temizler: satır sonlarını sadeleştirir, kontrol karakterlerini atar, uzunluğu sınırlar. */
export function validateCommentBody(input: string): Result<string, CommentBodyError> {
  const cleaned = input
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleaned.length === 0) return fail("empty");
  // Emoji gibi çift kodlu karakterler tek sayılsın diye kod noktalarıyla say.
  if (Array.from(cleaned).length > COMMENT_MAX_LENGTH) return fail("too_long");
  return ok(cleaned);
}

/** Bir yoruma yanıt verilirken yeni yorumun ebeveyni ve derinliği. Sınırı aşan yanıt düzleştirilir. */
export function resolveReplyParent(parent: { id: string; parentId: string | null; depth: number }): {
  parentId: string | null;
  depth: number;
} {
  if (parent.depth >= COMMENT_MAX_DEPTH) {
    return { parentId: parent.parentId ?? parent.id, depth: COMMENT_MAX_DEPTH };
  }
  return { parentId: parent.id, depth: parent.depth + 1 };
}

export type CommentTreeNode<T> = T & { replies: CommentTreeNode<T>[] };

interface TreeInput {
  id: string;
  parentId: string | null;
  createdAt: string;
}

/**
 * Düz yorum listesini ağaca çevirir. Ana yorumlar yeniden eskiye, yanıtlar eskiden yeniye sıralanır.
 * Ebeveyni bulunamayan (ör. sonradan silinmiş) yorum ana yorum sayılır; kendine ya da döngüye bağlanan
 * kayıtlar da ana yorum olur, böylece bozuk veri sonsuz döngüye yol açmaz.
 */
export function buildCommentTree<T extends TreeInput>(rows: readonly T[]): CommentTreeNode<T>[] {
  const nodes = new Map<string, CommentTreeNode<T>>();
  for (const row of rows) nodes.set(row.id, { ...row, replies: [] });

  const roots: CommentTreeNode<T>[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId && node.parentId !== node.id ? nodes.get(node.parentId) : undefined;
    if (parent && !isAncestor(nodes, node.id, parent.id)) parent.replies.push(node);
    else roots.push(node);
  }

  const byTime = (a: TreeInput, b: TreeInput) => Date.parse(a.createdAt) - Date.parse(b.createdAt);
  const sortReplies = (list: CommentTreeNode<T>[]) => {
    list.sort(byTime);
    for (const child of list) sortReplies(child.replies);
  };
  for (const root of roots) sortReplies(root.replies);
  roots.sort((a, b) => byTime(b, a));
  return roots;
}

/** `candidate`, `nodeId`'nin soyundan mı geliyor? (döngü tespiti) */
function isAncestor<T extends TreeInput>(nodes: Map<string, CommentTreeNode<T>>, nodeId: string, candidate: string): boolean {
  let current: string | null = candidate;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    if (current === nodeId) return true;
    seen.add(current);
    current = nodes.get(current)?.parentId ?? null;
  }
  return false;
}

/**
 * Silinmiş yorumları budar: yanıtı olmayan silinmiş yorum listeden çıkar; yanıtı olan yerinde kalır
 * (arayüz "silindi" gösterir) ki alt konuşma bağlamını kaybetmesin.
 */
export function pruneDeletedComments<T extends TreeInput & { deleted: boolean }>(
  nodes: readonly CommentTreeNode<T>[],
): CommentTreeNode<T>[] {
  const kept: CommentTreeNode<T>[] = [];
  for (const node of nodes) {
    const replies = pruneDeletedComments(node.replies);
    if (node.deleted && replies.length === 0) continue;
    kept.push({ ...node, replies });
  }
  return kept;
}
