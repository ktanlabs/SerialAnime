import { fromB64, isSafeHref, toB64, type Result } from "./core";

export const POST_MAX_LENGTH = 2000;
export const COMMENT_MAX_LENGTH = 1500;
export const MESSAGE_MAX_LENGTH = 2000;

export function validatePostBody(raw: unknown): Result<string, "empty" | "too_long" | "invalid"> {
  if (typeof raw !== "string") return { ok: false, error: "invalid" };
  const value = raw.trim();
  if (!value) return { ok: false, error: "empty" };
  if (value.length > POST_MAX_LENGTH) return { ok: false, error: "too_long" };
  return { ok: true, value };
}

export function validateCommentBody(raw: unknown): Result<string, "empty" | "too_long" | "invalid"> {
  if (typeof raw !== "string") return { ok: false, error: "invalid" };
  const value = raw.trim();
  if (!value) return { ok: false, error: "empty" };
  if (value.length > COMMENT_MAX_LENGTH) return { ok: false, error: "too_long" };
  return { ok: true, value };
}

export function extractHashtags(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(/#([a-zA-Z0-9_çğıöşüÇĞİÖŞÜ]+)/g)) {
    const tag = m[1]?.toLowerCase();
    if (tag && tag.length >= 2 && tag.length <= 40) found.add(tag);
  }
  return [...found];
}

export function extractMentions(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(/@([a-zA-Z0-9_]{3,24})/g)) {
    const u = m[1]?.toLowerCase();
    if (u) found.add(u);
  }
  return [...found];
}

export type CommentTreeNode<T = Record<string, unknown>> = T & {
  id: string;
  parentId: string | null;
  depth: number;
  deleted?: boolean;
  deletedAt?: Date | string | null;
  replies: Array<CommentTreeNode<T>>;
  children: Array<CommentTreeNode<T>>;
};

export function buildCommentTree<T extends { id: string; parentId: string | null }>(rows: T[]): Array<CommentTreeNode<T>> {
  const map = new Map<string, CommentTreeNode<T>>();
  const roots: Array<CommentTreeNode<T>> = [];
  for (const row of rows) {
    const node = { ...row, depth: 0, replies: [], children: [] } as CommentTreeNode<T>;
    map.set(row.id, node);
  }
  for (const row of rows) {
    const node = map.get(row.id)!;
    if (row.parentId && map.has(row.parentId)) {
      const parent = map.get(row.parentId)!;
      node.depth = parent.depth + 1;
      parent.replies.push(node);
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export function pruneDeletedComments<T extends { deleted?: boolean; deletedAt?: Date | string | null; replies: T[]; children: T[] }>(nodes: T[]): T[] {
  const out: T[] = [];
  for (const node of nodes) {
    const replies = pruneDeletedComments(node.replies ?? node.children ?? []);
    const isDeleted = Boolean(node.deleted || node.deletedAt);
    if (!isDeleted || replies.length > 0) out.push({ ...node, replies, children: replies });
  }
  return out;
}

export function resolveReplyParent(parent: { id: string; parentId: string | null; depth?: number } | null): { parentId: string | null; depth: number } {
  if (!parent) return { parentId: null, depth: 0 };
  if ((parent.depth ?? 0) >= 1 && parent.parentId) {
    return { parentId: parent.parentId, depth: 1 };
  }
  return { parentId: parent.id, depth: 1 };
}

export interface ProfilePrivacy {
  userId?: string;
  isPrivate: boolean;
}

export type FollowEdgeState = "none" | "following" | "requested";
export type FollowState = "self" | "blocked" | "following" | "requested" | "not_following";
export type FollowActionError = "self" | "blocked" | "already_following";

export interface ViewerRelation {
  viewerId?: string | null;
  targetId?: string;
  edge?: FollowEdgeState;
  isSelf?: boolean;
  isFollowing?: boolean;
  hasRequested?: boolean;
  requested?: boolean;
  isBlocked?: boolean;
  blockedByTarget?: boolean;
  blockedTarget?: boolean;
}

export function followStateFor(relation: ViewerRelation): FollowState {
  if (relation.isSelf || (relation.viewerId && relation.targetId && relation.viewerId === relation.targetId)) return "self";
  if (relation.isBlocked || relation.blockedByTarget || relation.blockedTarget) return "blocked";
  if (relation.edge === "following" || relation.isFollowing) return "following";
  if (relation.edge === "requested" || relation.hasRequested || relation.requested) return "requested";
  return "not_following";
}

export function canViewProfilePosts(privacy: ProfilePrivacy, relation: ViewerRelation): boolean {
  if (relation.isSelf || (relation.viewerId && relation.targetId && relation.viewerId === relation.targetId)) return true;
  if (relation.isBlocked || relation.blockedByTarget || relation.blockedTarget) return false;
  if (!privacy.isPrivate) return true;
  return relation.edge === "following" || Boolean(relation.isFollowing);
}

export type DirectMessagePermission =
  | "allowed"
  | "as_request"
  | "blocked"
  | "age_restricted"
  | "not_found"
  | "banned"
  | "frozen"
  | "muted";

export function canSendDirectMessage(options: {
  blocked?: boolean;
  recipientBlockedSender?: boolean;
  senderBlockedRecipient?: boolean;
  recipientIsPrivate?: boolean;
  recipientPrivate?: boolean;
  isFollowing?: boolean;
  senderFollowsRecipient?: boolean;
  senderMuted?: boolean;
}): DirectMessagePermission {
  if (options.blocked || options.recipientBlockedSender || options.senderBlockedRecipient) return "blocked";
  if (options.senderMuted) return "muted";
  const isPrivate = options.recipientIsPrivate ?? options.recipientPrivate;
  const follows = options.senderFollowsRecipient ?? options.isFollowing;
  if (isPrivate && !follows) return "as_request";
  return follows ? "allowed" : "as_request";
}

export function planFollowAction(
  privacy: ProfilePrivacy | boolean,
  relation: ViewerRelation,
): Result<{ action: "follow" | "request"; next: FollowEdgeState }, FollowActionError> {
  if (relation.isSelf || (relation.viewerId && relation.targetId && relation.viewerId === relation.targetId)) {
    return { ok: false, error: "self" };
  }
  if (relation.isBlocked || relation.blockedByTarget || relation.blockedTarget) {
    return { ok: false, error: "blocked" };
  }
  if (relation.edge === "following" || relation.isFollowing) {
    return { ok: false, error: "already_following" };
  }
  const isPrivate = typeof privacy === "boolean" ? privacy : privacy.isPrivate;
  return isPrivate
    ? { ok: true, value: { action: "request", next: "requested" } }
    : { ok: true, value: { action: "follow", next: "following" } };
}

export type NotificationType =
  | "follow"
  | "follow_request"
  | "follow_accept"
  | "like"
  | "comment"
  | "comment_like"
  | "reply"
  | "repost"
  | "mention"
  | "message"
  | "list"
  | "streak"
  | "security"
  | "moderation"
  | "system";

export interface NotificationRow {
  id: string;
  type: NotificationType | string;
  actorId?: string | null;
  actorUsername?: string | null;
  actorImage?: string | null;
  actorName?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  body?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationTarget {
  id: string;
  body?: string | null;
  authorUsername?: string | null;
  replyCount: number;
  type?: string;
}

export interface NotificationActor {
  id: string | null;
  username: string | null;
  image: string | null;
}

export interface NotificationGroup {
  id: string;
  key: string;
  type: NotificationType;
  targetType: string | null;
  targetId: string | null;
  body: string | null;
  count: number;
  actors: NotificationActor[];
  createdAt: string;
  latestAt: string;
  read: boolean;
  items: NotificationRow[];
}

export interface NotificationItem extends NotificationGroup {
  target: NotificationTarget | null;
}

export function groupNotifications(rows: NotificationRow[]): NotificationGroup[] {
  const map = new Map<string, NotificationGroup>();
  for (const row of rows) {
    const key = `${row.type}:${row.targetType ?? ""}:${row.targetId ?? row.id}`;
    const existing = map.get(key);
    const isRead = Boolean(row.readAt);
    const actor: NotificationActor = {
      id: row.actorId ?? null,
      username: row.actorUsername ?? row.actorName ?? null,
      image: row.actorImage ?? null,
    };
    if (existing) {
      existing.count += 1;
      existing.read = existing.read && isRead;
      existing.items.push(row);
      if (actor.id && !existing.actors.some((a) => a.id === actor.id)) {
        existing.actors.push(actor);
      }
    } else {
      map.set(key, {
        id: row.id,
        key,
        type: row.type as NotificationType,
        targetType: row.targetType ?? null,
        targetId: row.targetId ?? null,
        body: row.body ?? null,
        count: 1,
        actors: actor.id || actor.username ? [actor] : [],
        createdAt: row.createdAt,
        latestAt: row.createdAt,
        read: isRead,
        items: [row],
      });
    }
  }
  return [...map.values()];
}

export function summarizeActors(actors: Array<string | NotificationActor | null | undefined> | NotificationItem): string {
  const list = Array.isArray(actors) ? actors : actors.actors;
  const clean = list
    .map((a) => (typeof a === "string" ? a : a?.username))
    .filter((n): n is string => Boolean(n?.trim()));
  if (clean.length === 0) return "Birisi";
  if (clean.length === 1) return clean[0]!;
  if (clean.length === 2) return `${clean[0]} ve ${clean[1]}`;
  return `${clean[0]}, ${clean[1]} ve ${clean.length - 2} kişi daha`;
}

export interface ConversationLastMessage {
  text: string | null;
  mine: boolean;
  at: string;
}

export interface MessageReactionSummary {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface MessageReplyPreview {
  id: string;
  senderId: string;
  text: string | null;
}

const ALLOWED_REACTIONS = new Set(["👍", "❤️", "😂", "😮", "😢", "🔥", "🎉", "🙏"]);

export function isMessageReaction(value: unknown): value is string {
  return typeof value === "string" && ALLOWED_REACTIONS.has(value);
}

/* ---------- E2EE envelope helpers (Web Crypto ECDH P-256 + AES-GCM) ---------- */

export interface SendingDevice {
  deviceId: string;
  publicKey: string;
  privateKey: CryptoKey;
}

export interface TargetDevice {
  deviceId: string;
  publicKey: string;
}

export interface E2eeEnvelope {
  v: 1;
  s: string;
  iv: string;
  ct: string;
  r: Record<string, string>;
}

export async function generateDeviceKeys(): Promise<{ publicKey: string; privateKey: CryptoKey }> {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits", "deriveKey"]);
  const rawPub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { publicKey: toB64(rawPub), privateKey: pair.privateKey };
}

export function parseEnvelope(raw: string): { ok: true; envelope: E2eeEnvelope } | { ok: false; error: "invalid" } {
  try {
    const parsed = JSON.parse(raw) as Partial<E2eeEnvelope>;
    if (parsed && parsed.v === 1 && typeof parsed.s === "string" && typeof parsed.iv === "string" && typeof parsed.ct === "string" && parsed.r && typeof parsed.r === "object") {
      return { ok: true, envelope: parsed as E2eeEnvelope };
    }
    return { ok: false, error: "invalid" };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

async function deriveSharedAesKey(privateKey: CryptoKey, peerPublicKeyB64: string, saltInfo: string): Promise<CryptoKey> {
  const peerKey = await crypto.subtle.importKey(
    "raw",
    fromB64(peerPublicKeyB64) as BufferSource,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sharedBits = await crypto.subtle.deriveBits({ name: "ECDH", public: peerKey }, privateKey, 256);
  const enc = new TextEncoder();
  const mix = new Uint8Array(sharedBits.byteLength + enc.encode(saltInfo).byteLength);
  mix.set(new Uint8Array(sharedBits), 0);
  mix.set(enc.encode(saltInfo), sharedBits.byteLength);
  const digest = await crypto.subtle.digest("SHA-256", mix);
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptMessage(params: {
  plaintext: string;
  conversationId: string;
  sender: SendingDevice;
  targets: TargetDevice[];
}): Promise<string> {
  const msgKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const rawMsgKey = await crypto.subtle.exportKey("raw", msgKey);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ctBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, msgKey, new TextEncoder().encode(params.plaintext));
  const r: Record<string, string> = {};
  for (const target of params.targets) {
    const wrapKey = await deriveSharedAesKey(params.sender.privateKey, target.publicKey, params.conversationId);
    const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrapKey, rawMsgKey);
    r[target.deviceId] = toB64(new Uint8Array(wrapped));
  }
  const envelope: E2eeEnvelope = { v: 1, s: params.sender.deviceId, iv: toB64(iv), ct: toB64(new Uint8Array(ctBuf)), r };
  return JSON.stringify(envelope);
}

export async function decryptMessage(params: {
  envelope: string;
  conversationId: string;
  me: SendingDevice;
  senderPublicKey: (deviceId: string) => Promise<string | null>;
}): Promise<{ ok: true; plaintext: string } | { ok: false; error: string }> {
  const parsed = parseEnvelope(params.envelope);
  if (!parsed.ok) return { ok: false, error: "invalid_envelope" };
  const env = parsed.envelope;
  const wrappedB64 = env.r[params.me.deviceId];
  if (!wrappedB64) return { ok: false, error: "no_recipient_key" };
  const senderPub = await params.senderPublicKey(env.s);
  if (!senderPub) return { ok: false, error: "missing_sender_key" };
  try {
    const iv = fromB64(env.iv) as BufferSource;
    const wrapKey = await deriveSharedAesKey(params.me.privateKey, senderPub, params.conversationId);
    const rawMsgKey = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, wrapKey, fromB64(wrappedB64) as BufferSource);
    const msgKey = await crypto.subtle.importKey("raw", rawMsgKey, { name: "AES-GCM" }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, msgKey, fromB64(env.ct) as BufferSource);
    return { ok: true, plaintext: new TextDecoder().decode(plain) };
  } catch {
    return { ok: false, error: "decrypt_failed" };
  }
}

export async function safetyNumber(aKeys: string[], bKeys: string[]): Promise<string> {
  const all = [...aKeys, ...bKeys].sort().join("|");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(all)));
  const digits = Array.from(hash.slice(0, 15), (b) => String(b % 100).padStart(2, "0")).join("");
  return digits.match(/.{1,5}/g)?.join(" ") ?? digits;
}

/* ---------- Markdown AST parser ---------- */

export type Inline =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "link"; text: string; href: string };

export type MarkdownBlock =
  | { type: "heading"; level: 2 | 3; inlines: Inline[] }
  | { type: "list"; items: Inline[][] }
  | { type: "quote"; inlines: Inline[] }
  | { type: "paragraph"; inlines: Inline[] };

function parseInlines(line: string): Inline[] {
  const out: Inline[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push({ type: "text", text: line.slice(last, m.index) });
    if (m[1] && m[2]) {
      if (isSafeHref(m[2])) out.push({ type: "link", text: m[1], href: m[2].trim() });
      else out.push({ type: "text", text: m[1] });
    } else if (m[3]) out.push({ type: "bold", text: m[3] });
    else if (m[4]) out.push({ type: "italic", text: m[4] });
    last = re.lastIndex;
  }
  if (last < line.length) out.push({ type: "text", text: line.slice(last) });
  return out;
}

export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let listBuf: Inline[][] = [];
  const flushList = () => {
    if (listBuf.length > 0) {
      blocks.push({ type: "list", items: listBuf });
      listBuf = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith("### ")) {
      flushList();
      blocks.push({ type: "heading", level: 3, inlines: parseInlines(line.slice(4)) });
    } else if (line.startsWith("## ") || line.startsWith("# ")) {
      flushList();
      blocks.push({ type: "heading", level: 2, inlines: parseInlines(line.replace(/^#{1,2}\s+/, "")) });
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      listBuf.push(parseInlines(line.slice(2)));
    } else if (line.startsWith("> ")) {
      flushList();
      blocks.push({ type: "quote", inlines: parseInlines(line.slice(2)) });
    } else {
      flushList();
      blocks.push({ type: "paragraph", inlines: parseInlines(line) });
    }
  }
  flushList();
  return blocks;
}

/* ---------- Blog, announcements, releases ---------- */

export interface BlogInput {
  title: string;
  slug?: string;
  excerpt?: string;
  body: string;
  published?: boolean;
}

export function validateBlogInput(raw: Record<string, unknown>): Result<BlogInput, string> {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const body = typeof raw.body === "string" ? raw.body.trim() : "";
  if (title.length < 3 || title.length > 160) return { ok: false, error: "invalid_title" };
  if (body.length < 10) return { ok: false, error: "invalid_body" };
  return {
    ok: true,
    value: {
      title,
      slug: typeof raw.slug === "string" && raw.slug.trim() ? raw.slug.trim() : undefined,
      excerpt: typeof raw.excerpt === "string" ? raw.excerpt.trim() : undefined,
      body,
      published: Boolean(raw.published),
    },
  };
}

export type AnnouncementTone = "info" | "warning" | "success" | "critical";

export interface AnnouncementInput {
  title: string;
  message: string;
  body: string;
  tone: AnnouncementTone;
  linkHref: string | null;
  linkLabel: string | null;
  endsAt: Date | null;
  active: boolean;
}

export function validateAnnouncementInput(raw: Record<string, unknown>): Result<AnnouncementInput, string> {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const message = typeof raw.message === "string" ? raw.message.trim() : typeof raw.body === "string" ? raw.body.trim() : "";
  const toneRaw = typeof raw.tone === "string" ? raw.tone : "info";
  const tone: AnnouncementTone = toneRaw === "warning" || toneRaw === "success" || toneRaw === "critical" ? toneRaw : "info";
  if (!title || title.length > 140) return { ok: false, error: "invalid_title" };
  if (!message || message.length > 1000) return { ok: false, error: "invalid_body" };
  const linkHref = typeof raw.linkHref === "string" && raw.linkHref.trim() ? raw.linkHref.trim() : typeof raw.href === "string" && raw.href.trim() ? raw.href.trim() : null;
  if (linkHref && !isSafeHref(linkHref)) return { ok: false, error: "invalid_href" };
  const linkLabel = typeof raw.linkLabel === "string" && raw.linkLabel.trim() ? raw.linkLabel.trim() : null;
  const endsAtRaw = typeof raw.endsAt === "string" && raw.endsAt.trim() ? new Date(raw.endsAt) : null;
  const endsAt = endsAtRaw && !Number.isNaN(endsAtRaw.getTime()) ? endsAtRaw : null;
  return { ok: true, value: { title, message, body: message, tone, linkHref, linkLabel, endsAt, active: raw.active !== false } };
}

export type ReleaseChannel = "alpha" | "beta" | "stable";
export type BumpKind = "major" | "minor" | "patch";

export const RELEASE_NOTES_MAX_ITEMS = 20;
export const RELEASE_NOTES_ERROR_MESSAGES: Record<string, string> = {
  notes_empty: "En az bir sürüm notu gir.",
  notes_too_many: `En fazla ${RELEASE_NOTES_MAX_ITEMS} madde ekleyebilirsin.`,
  notes_too_long: "Her madde en fazla 200 karakter olabilir.",
  empty: "En az bir sürüm notu gir.",
  too_many: `En fazla ${RELEASE_NOTES_MAX_ITEMS} madde ekleyebilirsin.`,
  too_long: "Her madde en fazla 200 karakter olabilir.",
};

export interface VersionInfo {
  releaseId: number | null;
  version: string;
  channel: ReleaseChannel;
  label: string;
  releasedAt: string | null;
  notes: string[];
  announcedBuildId: string | null;
  announcedBuildTime: string | null;
}

export function isReleaseChannel(value: unknown): value is ReleaseChannel {
  return value === "alpha" || value === "beta" || value === "stable";
}

export function formatReleaseLabel(version: string, channel: ReleaseChannel): string {
  return channel === "stable" ? `v${version}` : `v${version}-${channel}`;
}

export function nextReleaseVersion(current: string | null, bump: BumpKind): string {
  const base = current && current.trim() ? current.trim() : "0.0.0";
  const parts = base.split(".").map((p) => Number.parseInt(p, 10) || 0);
  const [maj = 0, min = 0, pat = 0] = parts;
  if (bump === "major") return `${maj + 1}.0.0`;
  if (bump === "minor") return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

export function validateReleaseNotes(lines: readonly string[]): Result<string[], "too_many" | "too_long"> {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if (cleaned.length > RELEASE_NOTES_MAX_ITEMS) return { ok: false, error: "too_many" };
  if (cleaned.some((l) => l.length > 200)) return { ok: false, error: "too_long" };
  return { ok: true, value: cleaned };
}

export function shouldPromptUpdate(
  input: {
    clientBuildId?: string | null;
    clientBuildTime?: string | null;
    announcedBuildId?: string | null;
    announcedBuildTime?: string | null;
    localBuildTime?: string;
  } | string | undefined,
  info?: VersionInfo | null,
): boolean {
  if (typeof input === "object" && input !== null) {
    const localTime = input.clientBuildTime ?? input.localBuildTime;
    const remoteTime = input.announcedBuildTime;
    if (!localTime || !remoteTime) return false;
    if (input.clientBuildId && input.announcedBuildId && input.clientBuildId === input.announcedBuildId) return false;
    return new Date(remoteTime).getTime() > new Date(localTime).getTime();
  }
  if (!info?.announcedBuildTime || !input) return false;
  return new Date(info.announcedBuildTime).getTime() > new Date(input).getTime();
}

export function shouldPromptRelease(
  input: {
    releaseId?: number | null;
    acknowledgedReleaseId?: number | null;
    seenReleaseId?: number | null;
    latestReleaseId?: number | null;
  } | number | null,
  info?: VersionInfo | null,
): boolean {
  if (typeof input === "object" && input !== null) {
    const latest = input.releaseId ?? input.latestReleaseId;
    const seen = input.acknowledgedReleaseId ?? input.seenReleaseId;
    if (!latest) return false;
    return seen === null || seen === undefined || latest > seen;
  }
  if (!info?.releaseId) return false;
  return input === null || info.releaseId > input;
}

/* ---------- Moderation, DMCA, Bug Reports ---------- */

export const REPORT_REASONS = ["spam", "harassment", "spoiler", "nsfw", "copyright", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam",
  harassment: "Taciz / Nefret",
  spoiler: "Etiketsiz Spoiler",
  nsfw: "Uygunsuz İçerik",
  copyright: "Telif İhlali",
  other: "Diğer",
};

export const REPORT_STATUSES = ["pending", "actioned", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type ReportTargetType = "post" | "comment" | "user" | "list";
export type ResolveAction = "dismiss" | "remove_content" | "remove" | "warn" | "mute" | "ban" | "temp_ban" | "perma_ban";
export type ResolveActionResult = "resolved" | "dismissed" | "removed" | "warned" | "muted" | "banned";

export function nextStatusFor(action: ResolveAction): ReportStatus {
  return action === "dismiss" ? "dismissed" : "actioned";
}

export function isReportReason(v: unknown): v is ReportReason {
  return typeof v === "string" && (REPORT_REASONS as readonly string[]).includes(v);
}
export function isReportTargetType(v: unknown): v is ReportTargetType {
  return typeof v === "string" && ["post", "comment", "user", "list"].includes(v);
}
export function validateReportNote(raw: unknown): Result<string | null, "too_long"> {
  if (typeof raw !== "string") return { ok: true, value: null };
  const t = raw.trim();
  if (t.length > 500) return { ok: false, error: "too_long" };
  return { ok: true, value: t || null };
}

export const DMCA_STATUSES = ["pending", "accepted", "rejected", "counter_noticed"] as const;
export type DmcaStatus = (typeof DMCA_STATUSES)[number];
export function toDmcaStatus(value: string): DmcaStatus {
  return (DMCA_STATUSES as readonly string[]).includes(value) ? (value as DmcaStatus) : "pending";
}

export type DmcaFieldError =
  | "complainantName"
  | "complainantEmail"
  | "copyrightedWork"
  | "infringingLocation"
  | "signature"
  | "goodFaithStatement"
  | "accuracyStatement";

export const DMCA_FIELD_ERROR_MESSAGES: Record<DmcaFieldError, string> = {
  complainantName: "Hak sahibi adı en az 2 karakter olmalı.",
  complainantEmail: "Geçerli bir e-posta adresi gir.",
  copyrightedWork: "Telifli eseri açıkça tanımla.",
  infringingLocation: "İhlal eden bağlantı veya konumu belirt.",
  signature: "Elektronik imza gerekli.",
  goodFaithStatement: "İyi niyet beyanını onaylamalısın.",
  accuracyStatement: "Doğruluk beyanını onaylamalısın.",
};

export interface DmcaFormInput {
  complainantName: string;
  complainantEmail: string;
  copyrightedWork: string;
  infringingLocation: string;
  signature: string;
  goodFaithStatement?: boolean;
  accuracyStatement?: boolean;
}

export function validateDmcaForm(input: DmcaFormInput): Result<Required<Pick<DmcaFormInput, "complainantName" | "complainantEmail" | "copyrightedWork" | "infringingLocation" | "signature">>, DmcaFieldError> {
  const name = input.complainantName?.trim() ?? "";
  const email = input.complainantEmail?.trim().toLowerCase() ?? "";
  const work = input.copyrightedWork?.trim() ?? "";
  const loc = input.infringingLocation?.trim() ?? "";
  const sig = input.signature?.trim() ?? "";
  if (name.length < 2) return { ok: false, error: "complainantName" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: "complainantEmail" };
  if (work.length < 3) return { ok: false, error: "copyrightedWork" };
  if (loc.length < 5) return { ok: false, error: "infringingLocation" };
  if (input.goodFaithStatement === false) return { ok: false, error: "goodFaithStatement" };
  if (input.accuracyStatement === false) return { ok: false, error: "accuracyStatement" };
  if (sig.length < 2) return { ok: false, error: "signature" };
  return { ok: true, value: { complainantName: name, complainantEmail: email, copyrightedWork: work, infringingLocation: loc, signature: sig } };
}

export interface DmcaTargets {
  urls: string[];
  animes: number[];
  episodes: Array<{ anilistId: number; episode: number }>;
}

export function extractDmcaTargets(text: string, host?: string): DmcaTargets {
  const urls = new Set<string>();
  const animes = new Set<number>();
  const episodes: Array<{ anilistId: number; episode: number }> = [];
  const epKeys = new Set<string>();
  for (const m of text.matchAll(/https?:\/\/[^\s,]+/g)) {
    const u = m[0];
    if (!u) continue;
    urls.add(u);
    try {
      const parsed = new URL(u);
      if (!host || parsed.host === host) {
        const epMatch = /\/anime\/[^/]*-(\d+)\/bolum\/(\d+)/.exec(parsed.pathname);
        if (epMatch) {
          const aid = Number(epMatch[1]);
          const ep = Number(epMatch[2]);
          const key = `${aid}:${ep}`;
          if (!epKeys.has(key)) {
            epKeys.add(key);
            episodes.push({ anilistId: aid, episode: ep });
          }
          continue;
        }
        const aMatch = /\/anime\/[^/]*-(\d+)/.exec(parsed.pathname);
        if (aMatch) animes.add(Number(aMatch[1]));
      }
    } catch {
      // ignore invalid URL
    }
  }
  return { urls: [...urls], animes: [...animes], episodes };
}

export const BUG_REPORT_STATUSES = ["open", "triaged", "resolved", "wont_fix"] as const;
export type BugReportStatus = (typeof BUG_REPORT_STATUSES)[number];
export type BugReportError = "title" | "description" | "pageUrl";

export const BUG_REPORT_ERROR_MESSAGES: Record<BugReportError, string> = {
  title: "Başlık en az 4 karakter olmalı.",
  description: "Açıklama en az 10 karakter olmalı.",
  pageUrl: "Geçerli bir sayfa adresi gir.",
};

export interface BugReportInput {
  title: string;
  description: string;
  pageUrl?: string | null;
}

export function validateBugReport(input: BugReportInput): Result<{ title: string; description: string; pageUrl: string }, BugReportError> {
  const title = input.title?.trim() ?? "";
  const description = input.description?.trim() ?? "";
  const pageUrl = input.pageUrl?.trim() ?? "";
  if (title.length < 4 || title.length > 140) return { ok: false, error: "title" };
  if (description.length < 10 || description.length > 3000) return { ok: false, error: "description" };
  if (pageUrl && !isSafeHref(pageUrl)) return { ok: false, error: "pageUrl" };
  return { ok: true, value: { title, description, pageUrl } };
}
