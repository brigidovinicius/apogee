import "server-only";

import { and, count, desc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/members/db";
import { blogMedia, blogPost, blogPostEvent } from "@/lib/members/schema";
import type { BlogCategory, BlogStatus } from "./shared";

const PAGE_SIZE = 12;

function publicCondition(now: Date) {
  return or(
    and(eq(blogPost.status, "published"), lte(blogPost.publishedAt, now)),
    and(eq(blogPost.status, "scheduled"), lte(blogPost.scheduledAt, now)),
  )!;
}

const visibleAt = sql<Date>`coalesce(${blogPost.publishedAt}, ${blogPost.scheduledAt})`;

export async function listPublicPosts(category: BlogCategory | null, page: number) {
  const where = category ? and(publicCondition(new Date()), eq(blogPost.category, category)) : publicCondition(new Date());
  const db = getDb();
  const [posts, [{ total }]] = await Promise.all([
    db.select().from(blogPost).where(where)
      .orderBy(desc(blogPost.featured), desc(visibleAt), desc(blogPost.id))
      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(blogPost).where(where),
  ]);
  return { posts, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getPublicPost(slug: string) {
  const [post] = await getDb().select().from(blogPost)
    .where(and(eq(blogPost.slug, slug), publicCondition(new Date()))).limit(1);
  return post ?? null;
}

export async function listPublicPostUrls() {
  return getDb().select({ slug: blogPost.slug, updatedAt: blogPost.updatedAt })
    .from(blogPost).where(and(publicCondition(new Date()), eq(blogPost.seoNoIndex, false))).orderBy(desc(blogPost.updatedAt));
}

export async function listAdminPosts(page: number) {
  const db = getDb();
  const [posts, [{ total }]] = await Promise.all([
    db.select().from(blogPost).orderBy(desc(blogPost.updatedAt), desc(blogPost.id))
      .limit(30).offset((page - 1) * 30),
    db.select({ total: count() }).from(blogPost),
  ]);
  return { posts, total, pages: Math.max(1, Math.ceil(total / 30)) };
}

export async function getAdminPost(id: number) {
  const [post] = await getDb().select().from(blogPost).where(eq(blogPost.id, id)).limit(1);
  return post ?? null;
}

export async function listPostEvents(id: number) {
  return getDb().select().from(blogPostEvent).where(eq(blogPostEvent.postId, id))
    .orderBy(desc(blogPostEvent.createdAt), desc(blogPostEvent.id)).limit(15);
}

export async function listPostMedia(postId: number) {
  return getDb().select({ id: blogMedia.id, postId: blogMedia.postId, alt: blogMedia.alt, caption: blogMedia.caption,
    width: blogMedia.width, height: blogMedia.height, createdAt: blogMedia.createdAt })
    .from(blogMedia).where(eq(blogMedia.postId, postId))
    .orderBy(desc(blogMedia.createdAt));
}

export async function getCoverMedia(ids: string[]) {
  if (!ids.length) return [];
  return getDb().select({ id: blogMedia.id, postId: blogMedia.postId, alt: blogMedia.alt,
    width: blogMedia.width, height: blogMedia.height }).from(blogMedia).where(inArray(blogMedia.id, ids));
}

export async function createPostMedia(input: typeof blogMedia.$inferInsert) {
  const [media] = await getDb().insert(blogMedia).values(input).returning({ id: blogMedia.id, postId: blogMedia.postId,
    alt: blogMedia.alt, caption: blogMedia.caption, width: blogMedia.width, height: blogMedia.height });
  return media;
}

export async function getPostMediaImage(mediaId: string, includePrivate: boolean) {
  const where = includePrivate ? eq(blogMedia.id, mediaId) : and(eq(blogMedia.id, mediaId), publicCondition(new Date()));
  const [media] = await getDb().select({ image: blogMedia.image }).from(blogMedia)
    .innerJoin(blogPost, eq(blogMedia.postId, blogPost.id)).where(where).limit(1);
  return media?.image ?? null;
}

export async function removePostMedia(postId: number, mediaId: string) {
  return getDb().transaction(async (tx) => {
    const [post] = await tx.select().from(blogPost).where(eq(blogPost.id, postId)).limit(1);
    const [media] = await tx.select({ id: blogMedia.id }).from(blogMedia).where(and(eq(blogMedia.postId, postId), eq(blogMedia.id, mediaId))).limit(1);
    if (!post || !media) return "missing" as const;
    if (post.coverMediaId === mediaId || post.body.includes(`[[media:${mediaId}]]`)) return "used" as const;
    await tx.delete(blogMedia).where(eq(blogMedia.id, mediaId));
    return media;
  });
}

export type BlogPostRow = typeof blogPost.$inferSelect;

export type BlogWriteTransaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export type BlogWriteInput = {
  id: number | null;
  revision: number | null;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: BlogCategory;
  featured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  seoNoIndex: boolean;
  coverMediaId: string | null;
  videoUrl: string | null;
  intent: "save" | "publish" | "schedule" | "unpublish" | "archive";
  scheduledAt: Date | null;
  actorId: string;
  actorName: string;
  publishedAtOverride?: Date;
};

export async function savePost(input: BlogWriteInput) {
  return getDb().transaction((tx) => savePostInTransaction(tx, input));
}

export async function savePostInTransaction(tx: BlogWriteTransaction, input: BlogWriteInput):
  Promise<{ id: number; slug: string } | "conflict"> {
  // Match the worker lock order before touching a post or its review trigger.
  const installed = await tx.execute(sql`select to_regclass('blog_worker.control') is not null as ready`);
  if (installed[0]?.ready) await tx.execute(sql`select singleton from blog_worker.control where singleton=true for update`);
  const now = new Date();
  const current = input.id === null ? null : (await tx.select().from(blogPost).where(eq(blogPost.id, input.id)).limit(1))[0];
  if (input.id !== null && (!current || current.revision !== input.revision)) return "conflict";
  if (input.coverMediaId && (!current || !(await tx.select({ id: blogMedia.id }).from(blogMedia)
    .where(and(eq(blogMedia.postId, current.id), eq(blogMedia.id, input.coverMediaId))).limit(1)).length)) return "conflict";

  let status: BlogStatus = current?.status ?? "draft";
  let publishedAt = current?.publishedAt ?? null;
  let scheduledAt = current?.scheduledAt ?? null;
  if (input.intent === "publish") { status = "published"; publishedAt = input.publishedAtOverride ?? now; scheduledAt = null; }
  if (input.intent === "schedule") { status = "scheduled"; scheduledAt = input.scheduledAt; publishedAt = null; }
  if (input.intent === "unpublish") { status = "draft"; publishedAt = null; scheduledAt = null; }
  if (input.intent === "archive") { status = "archived"; publishedAt = null; scheduledAt = null; }
  if (input.intent === "save" && status === "archived") status = "draft";

  const fields = {
    slug: input.slug, title: input.title, excerpt: input.excerpt, body: input.body.replace(/\r\n?/g, "\n"),
    category: input.category, featured: input.featured, seoTitle: input.seoTitle,
    seoDescription: input.seoDescription, focusKeyword: input.focusKeyword,
    seoNoIndex: input.seoNoIndex, coverMediaId: input.coverMediaId, videoUrl: input.videoUrl,
    status, publishedAt, scheduledAt, updatedAt: now,
  };
  const [post] = current
    ? await tx.update(blogPost).set({ ...fields, revision: current.revision + 1 })
      .where(and(eq(blogPost.id, current.id), eq(blogPost.revision, current.revision)))
      .returning({ id: blogPost.id, slug: blogPost.slug })
    : await tx.insert(blogPost).values({ ...fields, authorId: input.actorId, authorName: input.actorName })
      .returning({ id: blogPost.id, slug: blogPost.slug });
  if (!post) return "conflict";
  await tx.insert(blogPostEvent).values({
    postId: post.id, actorId: input.actorId, actorName: input.actorName,
    action: input.intent === "save" ? (current ? "editado" : "criado") : input.intent,
  });
  return post;
}
