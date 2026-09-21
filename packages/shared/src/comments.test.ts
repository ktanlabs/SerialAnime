import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_DEPTH,
  COMMENT_MAX_LENGTH,
  buildCommentTree,
  pruneDeletedComments,
  resolveReplyParent,
  validateCommentBody,
} from "./comments";

describe("validateCommentBody", () => {
  it("metni kırpar ve satır sonlarını sadeleştirir", () => {
    expect(validateCommentBody("  merhaba \r\n\r\n\r\n\r\n dünya  ")).toEqual({ ok: true, value: "merhaba\n\n dünya" });
  });

  it("boş ve yalnızca boşluktan oluşan metni reddeder", () => {
    expect(validateCommentBody("   \n ")).toEqual({ ok: false, error: "empty" });
    expect(validateCommentBody("\u0000\u0007")).toEqual({ ok: false, error: "empty" });
  });

  it("uzunluğu kod noktasıyla sayar", () => {
    expect(validateCommentBody("a".repeat(COMMENT_MAX_LENGTH)).ok).toBe(true);
    expect(validateCommentBody("a".repeat(COMMENT_MAX_LENGTH + 1))).toEqual({ ok: false, error: "too_long" });
    expect(validateCommentBody("😀".repeat(COMMENT_MAX_LENGTH)).ok).toBe(true);
  });
});

describe("resolveReplyParent", () => {
  it("normal yanıtta derinliği bir artırır", () => {
    expect(resolveReplyParent({ id: "a", parentId: null, depth: 0 })).toEqual({ parentId: "a", depth: 1 });
  });

  it("sınırdaki yoruma yanıtı üst seviyeye düzleştirir", () => {
    expect(resolveReplyParent({ id: "c", parentId: "b", depth: COMMENT_MAX_DEPTH })).toEqual({
      parentId: "b",
      depth: COMMENT_MAX_DEPTH,
    });
  });
});

describe("buildCommentTree", () => {
  const row = (id: string, parentId: string | null, createdAt: string) => ({ id, parentId, createdAt });

  it("ağacı kurar; ana yorumlar yeniden eskiye, yanıtlar eskiden yeniye sıralanır", () => {
    const tree = buildCommentTree([
      row("r1", null, "2026-09-20T10:00:00Z"),
      row("r2", null, "2026-09-20T11:00:00Z"),
      row("c2", "r1", "2026-09-20T10:30:00Z"),
      row("c1", "r1", "2026-09-20T10:10:00Z"),
      row("g1", "c1", "2026-09-20T10:40:00Z"),
    ]);
    expect(tree.map((n) => n.id)).toEqual(["r2", "r1"]);
    expect(tree[1]?.replies.map((n) => n.id)).toEqual(["c1", "c2"]);
    expect(tree[1]?.replies[0]?.replies.map((n) => n.id)).toEqual(["g1"]);
  });

  it("ebeveyni olmayan yorumu ana yorum yapar", () => {
    const tree = buildCommentTree([row("x", "yok", "2026-09-20T10:00:00Z")]);
    expect(tree.map((n) => n.id)).toEqual(["x"]);
  });

  it("döngü ve kendine bağlanan kayıtlarda sonsuz döngüye girmez", () => {
    const tree = buildCommentTree([
      row("a", "b", "2026-09-20T10:00:00Z"),
      row("b", "a", "2026-09-20T10:01:00Z"),
      row("s", "s", "2026-09-20T10:02:00Z"),
    ]);
    expect(tree.length).toBeGreaterThan(0);
    const count = (nodes: typeof tree): number => nodes.reduce((sum, n) => sum + 1 + count(n.replies), 0);
    expect(count(tree)).toBe(3);
  });

  it("girdi dizisini değiştirmez", () => {
    const input = [row("a", null, "2026-09-20T10:00:00Z"), row("b", null, "2026-09-20T11:00:00Z")];
    buildCommentTree(input);
    expect(input.map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("pruneDeletedComments", () => {
  const row = (id: string, parentId: string | null, deleted: boolean) => ({
    id,
    parentId,
    deleted,
    createdAt: "2026-09-20T10:00:00Z",
  });

  it("yanıtı olmayan silinmiş yorumu çıkarır", () => {
    const tree = buildCommentTree([row("a", null, true), row("b", null, false)]);
    expect(pruneDeletedComments(tree).map((n) => n.id)).toEqual(["b"]);
  });

  it("yanıtı olan silinmiş yorumu yerinde tutar", () => {
    const tree = buildCommentTree([row("a", null, true), row("b", "a", false)]);
    const pruned = pruneDeletedComments(tree);
    expect(pruned.map((n) => n.id)).toEqual(["a"]);
    expect(pruned[0]?.replies.map((n) => n.id)).toEqual(["b"]);
  });

  it("tamamı silinmiş zinciri kaldırır", () => {
    const tree = buildCommentTree([row("a", null, true), row("b", "a", true)]);
    expect(pruneDeletedComments(tree)).toEqual([]);
  });
});
