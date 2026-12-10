import "server-only";

import { getSql } from "@/lib/members/db";
import { lockEditorialWriter, requireEditorialCapability } from "./access";
import { editorialId } from "./forms";
import type { EditorialArea } from "./permissions";

export type DraftKind = "opportunity" | "article" | "pitch";
export type DraftBase = { id: string; revision: number };
export type DraftLocation = { id: string; revision: number };

type DraftSummary = {
  id: string;
  title: string;
  kind: DraftKind;
  revision: number;
  baseId: string | null;
  updatedAt: Date;
  publicationStatus: "pending" | "applied" | "rejected" | null;
};
type Draft = DraftSummary & { baseRevision: number | null; payload: unknown };
const draftPageSize = 24;

export async function listEditorialDrafts(area: EditorialArea, page: number) {
  await requireEditorialCapability(`${area}.read`);
  const rows = await getSql()<DraftSummary[]>`select draft.id, draft.title, draft.kind, draft.revision,
    draft.base_id as "baseId", draft.updated_at as "updatedAt", publication.status as "publicationStatus"
    from public.editorial_draft draft left join public.editorial_publication publication
      on publication.draft_id = draft.id and publication.revision = draft.revision
    where draft.area = ${area} order by draft.updated_at desc, draft.id desc
    limit ${draftPageSize + 1} offset ${(page - 1) * draftPageSize}`;
  return { rows: rows.slice(0, draftPageSize), hasNext: rows.length > draftPageSize };
}

export async function getEditorialDraft(area: EditorialArea, id: string) {
  await requireEditorialCapability(`${area}.read`);
  const [draft] = await getSql()<Draft[]>`select draft.id, draft.title, draft.kind, draft.revision,
    draft.base_id as "baseId", draft.base_revision as "baseRevision", draft.updated_at as "updatedAt", version.payload,
    publication.status as "publicationStatus"
    from public.editorial_draft draft
    join public.editorial_draft_revision version on version.draft_id = draft.id and version.revision = draft.revision
    left join public.editorial_publication publication on publication.draft_id = draft.id and publication.revision = draft.revision
    where draft.area = ${area} and draft.id = ${id}::uuid`;
  return draft ?? null;
}

export async function saveEditorialDraft(input: {
  area: EditorialArea;
  kind: DraftKind;
  draft: DraftLocation;
  base: DraftBase | null;
  title: string;
  payload: Record<string, unknown>;
}) {
  const { area, kind, draft, base, title, payload } = input;
  const editing = draft.revision > 0;
  const member = await requireEditorialCapability(`${area}.${editing || base ? "edit" : "create"}`);
  if (!editorialId.test(draft.id) || !Number.isSafeInteger(draft.revision) || draft.revision < 0 || draft.revision > 2147483647) {
    return { status: "conflict" as const };
  }
  const content = JSON.stringify(payload);
  return getSql().begin(async (tx) => {
    if (!await lockEditorialWriter(tx, member.id, area)) return { status: "forbidden" as const };
    if (editing) {
      const [current] = await tx`select id from public.editorial_draft
        where id = ${draft.id}::uuid and area = ${area} and kind = ${kind} and revision = ${draft.revision} for update`;
      if (!current) return { status: "conflict" as const };
      const [publication] = await tx`select status from public.editorial_publication
        where draft_id = ${draft.id}::uuid and revision = ${draft.revision} and status in ('pending', 'applied')`;
      if (publication) return { status: "locked" as const };
    }

    const [saved] = editing ? await tx<{ id: string; revision: number }[]>`
      update public.editorial_draft set title = ${title}, revision = revision + 1, updated_at = now()
      where id = ${draft.id}::uuid and area = ${area} and kind = ${kind} and revision = ${draft.revision}
      returning id, revision`
      : await tx<{ id: string; revision: number }[]>`
      insert into public.editorial_draft (id, area, kind, base_id, base_revision, title)
      values (${draft.id}::uuid, ${area}, ${kind}, ${base?.id ?? null}, ${base?.revision ?? null}, ${title})
      on conflict (id) do nothing returning id, revision`;
    if (!saved) {
      if (editing) return { status: "conflict" as const };
      const [repeated] = await tx<{ id: string; revision: number }[]>`
        select draft.id, draft.revision from public.editorial_draft draft
        join public.editorial_draft_revision version on version.draft_id = draft.id and version.revision = 1
        where draft.id = ${draft.id}::uuid and draft.area = ${area} and draft.kind = ${kind} and draft.revision = 1
          and draft.base_id is not distinct from ${base?.id ?? null}
          and draft.base_revision is not distinct from ${base?.revision ?? null}
          and version.actor_id = ${member.id} and version.payload = ${content}::jsonb`;
      return repeated ? { status: "saved" as const, ...repeated } : { status: "conflict" as const };
    }
    await tx`insert into public.editorial_draft_revision (draft_id, revision, actor_id, payload)
      values (${saved.id}::uuid, ${saved.revision}, ${member.id}, ${content}::jsonb)`;
    return { status: "saved" as const, ...saved };
  });
}
