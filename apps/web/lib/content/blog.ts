import "server-only";

import { and, db, desc, eq, schema, sql } from "@serialanime/db";
import { excerptFromBody, slugify, type BlogInput } from "@serialanime/shared";

export interface BlogListItem {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  authorName: string | null;
}

export interface BlogPostFull extends BlogListItem {
  body: string;
  updatedAt: string;
}

const publishedOnly = and(eq(schema.blogPost.status, "published"), sql`${schema.blogPost.publishedAt} <= now()`);

export async function listPublishedPosts(limit = 20, offset = 0): Promise<BlogListItem[]> {
  const rows = await db
    .select({
      slug: schema.blogPost.slug,
      title: schema.blogPost.title,
      excerpt: schema.blogPost.excerpt,
      body: schema.blogPost.body,
      publishedAt: schema.blogPost.publishedAt,
      authorName: schema.user.username,
    })
    .from(schema.blogPost)
    .leftJoin(schema.user, eq(schema.blogPost.authorId, schema.user.id))
    .where(publishedOnly)
    .orderBy(desc(schema.blogPost.publishedAt))
    .limit(limit)
    .offset(offset);
  return rows.map((row) => ({
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt || excerptFromBody(row.body),
    publishedAt: (row.publishedAt ?? new Date()).toISOString(),
    authorName: row.authorName,
  }));
}

export async function getPublishedPost(slug: string): Promise<BlogPostFull | null> {
  const [row] = await db
    .select({
      slug: schema.blogPost.slug,
      title: schema.blogPost.title,
      excerpt: schema.blogPost.excerpt,
      body: schema.blogPost.body,
      publishedAt: schema.blogPost.publishedAt,
      updatedAt: schema.blogPost.updatedAt,
      authorName: schema.user.username,
    })
    .from(schema.blogPost)
    .leftJoin(schema.user, eq(schema.blogPost.authorId, schema.user.id))
    .where(and(eq(schema.blogPost.slug, slug), publishedOnly))
    .limit(1);
  if (!row) return null;
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt || excerptFromBody(row.body),
    body: row.body,
    publishedAt: (row.publishedAt ?? row.updatedAt).toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    authorName: row.authorName,
  };
}

/** Yönetim listesi: taslaklar dahil. */
export async function listAllPostsForAdmin() {
  const rows = await db.select().from(schema.blogPost).orderBy(desc(schema.blogPost.updatedAt)).limit(100);
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title, 60) || "yazi";
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const [taken] = await db.select({ id: schema.blogPost.id }).from(schema.blogPost).where(eq(schema.blogPost.slug, candidate)).limit(1);
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function createBlogPost(authorId: string, input: BlogInput): Promise<{ id: string; slug: string } | null> {
  const slug = await uniqueSlug(input.title);
  const [created] = await db
    .insert(schema.blogPost)
    .values({ slug, title: input.title, excerpt: input.excerpt, body: input.body, authorId })
    .returning({ id: schema.blogPost.id, slug: schema.blogPost.slug });
  return created ?? null;
}

/** Slug yayınlanmış adreslerin bozulmaması için DEĞİŞMEZ; yalnızca içerik ve (isteğe bağlı) durum güncellenir. */
export async function updateBlogPost(id: string, input: BlogInput, status?: "draft" | "published"): Promise<boolean> {
  const publishing = status === "published";
  const rows = await db
    .update(schema.blogPost)
    .set({
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      updatedAt: sql`now()`,
      ...(status ? { status } : {}),
      // İlk yayınlanma zamanı korunur (yeniden yayınlamada değişmez).
      ...(publishing ? { publishedAt: sql`coalesce(${schema.blogPost.publishedAt}, now())` } : {}),
    })
    .where(eq(schema.blogPost.id, id))
    .returning({ id: schema.blogPost.id });
  return rows.length > 0;
}

/** Yazıyı kalıcı olarak siler; yayın adresi de yayından kalkar. */
export async function deleteBlogPost(id: string): Promise<boolean> {
  const rows = await db.delete(schema.blogPost).where(eq(schema.blogPost.id, id)).returning({ id: schema.blogPost.id });
  return rows.length > 0;
}
