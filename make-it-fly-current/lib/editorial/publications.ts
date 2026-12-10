import "server-only";

import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { savePostInTransaction, type BlogWriteTransaction } from "@/lib/blog/data";
import { blogSlug } from "@/lib/blog/shared";
import { getDb } from "@/lib/members/db";
import { blogPost } from "@/lib/members/schema";
import { requireEditorialCapability } from "./access";
import type { DraftKind, DraftLocation } from "./drafts";
import { blogDraftSchema, editorialId, radarDraftSchema } from "./forms";
import { editorialRole, type EditorialArea } from "./permissions";
import { radarPublicationAvailable, sendRadarPublication } from "./radar-publication";

type PublicationRow = {
  request_id: string;
  submitted_by: string;
  target_id: string | null;
  status: "pending" | "applied" | "rejected";
};
type RevisionRow = { kind: DraftKind; base_id: string | null; base_revision: number | null; payload: unknown };
type PublicationResult =
  | { status: "applied"; target: string; slug?: string }
  | { status: "forbidden" | "stale" | "incomplete" | "slug" | "review" | "scheduled" | "disabled" | "pending" | "rejected" };

async function lockPublisher(tx: BlogWriteTransaction, actorId: string, area: EditorialArea) {
  const [account] = await tx.execute<{ name: string; role: string }>(sql`
    select name, role from public."user" where id = ${actorId} and email_verified and not blocked for share`);
  if (account?.role === "admin") return account;
  if (account?.role !== "member") return null;
  const [grant] = await tx.execute(sql`select role from public.editorial_role_grant
    where user_id = ${actorId} and role = ${editorialRole(area, "publish")} for share`);
  return grant ? account : null;
}

async function lockRevision(tx: BlogWriteTransaction, area: EditorialArea, draft: DraftLocation) {
  const [revision] = await tx.execute<RevisionRow>(sql`select d.kind, d.base_id, d.base_revision, r.payload
    from public.editorial_draft d join public.editorial_draft_revision r on r.draft_id = d.id and r.revision = d.revision
    where d.id = ${draft.id}::uuid and d.area = ${area} and d.revision = ${draft.revision} for update of d`);
  return revision;
}

async function existingPublication(tx: BlogWriteTransaction, draft: DraftLocation) {
  const [row] = await tx.execute<PublicationRow>(sql`select request_id, submitted_by, status, target_id
    from public.editorial_publication where draft_id = ${draft.id}::uuid and revision = ${draft.revision}`);
  return row;
}

function blogFailure(error: unknown): "review" | "slug" | null {
  for (let level = 0; level < 3 && error && typeof error === "object"; level += 1) {
    if ("code" in error && error.code === "23505") return "slug";
    if ("code" in error && error.code === "P0001" && "message" in error && error.message === "blog_factual_review_required") return "review";
    error = "cause" in error ? error.cause : null;
  }
  return null;
}

async function publishBlog(draft: DraftLocation, actorId: string): Promise<PublicationResult> {
  try {
    return await getDb().transaction(async (tx): Promise<PublicationResult> => {
      const actor = await lockPublisher(tx, actorId, "blog");
      if (!actor) return { status: "forbidden" };
      const revision = await lockRevision(tx, "blog", draft);
      if (revision?.kind !== "article") return { status: "stale" };
      const previous = await existingPublication(tx, draft);
      if (previous?.status === "applied" && previous.target_id) {
        const [post] = await tx.select({ slug: blogPost.slug }).from(blogPost).where(eq(blogPost.id, Number(previous.target_id)));
        return { status: "applied", target: previous.target_id, slug: post?.slug };
      }
      const parsed = blogDraftSchema.safeParse(revision.payload);
      if (!parsed.success || parsed.data.excerpt.length < 20 || parsed.data.body.trim().length < 50) return { status: "incomplete" };
      const article = parsed.data;
      const slug = blogSlug(article.slug || article.title);
      if (slug.length < 3) return { status: "slug" };
      const id = revision.base_id === null ? null : Number(revision.base_id);
      const [base] = id === null ? [] : await tx.select().from(blogPost).where(eq(blogPost.id, id)).limit(1);
      if (id !== null && (!base || base.revision !== revision.base_revision || base.status === "archived")) return { status: "stale" };
      const start = base?.publishedAt ?? base?.scheduledAt;
      if (start && +start > Date.now()) return { status: "scheduled" };
      if (base && start && slug !== base.slug) return { status: "slug" };

      const saved = await savePostInTransaction(tx, {
        ...article, slug, id, revision: revision.base_revision,
        seoTitle: article.seoTitle || null, seoDescription: article.seoDescription || null,
        focusKeyword: article.focusKeyword || null, videoUrl: article.videoUrl || null,
        coverMediaId: base?.coverMediaId ?? null, intent: "publish", scheduledAt: null,
        publishedAtOverride: start ?? undefined, actorId, actorName: actor.name,
      });
      if (saved === "conflict") return { status: "stale" };
      await tx.execute(sql`insert into public.editorial_publication
        (draft_id, revision, request_id, status, target_id, submitted_by, applied_by)
        values (${draft.id}::uuid, ${draft.revision}, ${randomUUID()}::uuid, 'applied', ${String(saved.id)}, ${actorId}, ${actorId})`);
      return { status: "applied", target: String(saved.id), slug: saved.slug };
    });
  } catch (error) {
    const status = blogFailure(error);
    if (status) return { status };
    throw error;
  }
}

async function publishRadar(draft: DraftLocation, actorId: string): Promise<PublicationResult> {
  if (!radarPublicationAvailable()) return { status: "disabled" };

  const reservation = await getDb().transaction(async (tx) => {
    if (!await lockPublisher(tx, actorId, "radar")) return { status: "forbidden" as const };
    const revision = await lockRevision(tx, "radar", draft);
    if (revision?.kind !== "opportunity") return { status: "stale" as const };
    const previous = await existingPublication(tx, draft);
    if (previous?.status === "applied" && previous.target_id) return { status: "applied" as const, target: previous.target_id };
    if (previous?.status === "rejected") return { status: "rejected" as const };
    const parsed = radarDraftSchema.safeParse(revision.payload);
    if (!parsed.success) return { status: "incomplete" as const };
    const requestId = previous?.request_id ?? randomUUID();
    if (!previous) await tx.execute(sql`insert into public.editorial_publication
      (draft_id, revision, request_id, status, submitted_by)
      values (${draft.id}::uuid, ${draft.revision}, ${requestId}::uuid, 'pending', ${actorId})`);
    const submittedBy = previous?.submitted_by ?? actorId;
    const payload = { ...parsed.data, id: revision.base_id, version: revision.base_revision, actor: `apogee:${submittedBy}` };
    return { status: "reserved" as const, requestId, submittedBy, payload };
  });
  if (reservation.status !== "reserved") return reservation;

  const result = await sendRadarPublication(reservation.requestId, reservation.payload);
  if (result.status === "pending") return result;
  const target = result.status === "applied" ? result.id : null;
  await getDb().execute(sql`update public.editorial_publication set status = ${result.status}, target_id = ${target},
    applied_by = ${target ? reservation.submittedBy : null}, updated_at = now()
    where request_id = ${reservation.requestId}::uuid and status = 'pending'`);
  if (result.status === "applied") return { status: "applied", target: result.id };
  return { status: result.stale ? "stale" : "rejected" };
}

export async function publishEditorialDraft(area: EditorialArea, draft: DraftLocation): Promise<PublicationResult> {
  const member = await requireEditorialCapability(`${area}.publish`);
  if (!editorialId.test(draft.id) || !Number.isSafeInteger(draft.revision) || draft.revision < 1 || draft.revision > 2147483647) {
    return { status: "stale" };
  }
  return area === "blog" ? publishBlog(draft, member.id) : publishRadar(draft, member.id);
}
