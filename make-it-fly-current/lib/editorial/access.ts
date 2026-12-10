import "server-only";

import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import type postgres from "postgres";
import { cache } from "react";
import { getCurrentMember, type CurrentMember } from "@/lib/members/dal";
import { getSql } from "@/lib/members/db";
import { editorialRole, hasEditorialCapability, type EditorialArea, type EditorialCapability, type EditorialRole } from "./permissions";

export const editorialPath = "/membros/editorial";

export const editorialStorageReady = cache(async () => {
  const [result] = await getSql()`select
    to_regclass('public.editorial_role_grant') is not null and
    to_regclass('public.editorial_role_event') is not null and
    to_regclass('public.editorial_draft') is not null and
    to_regclass('public.editorial_draft_revision') is not null and
    to_regclass('public.editorial_publication') is not null as ready`;
  return result?.ready === true;
});

export const editorialAccess = cache(async (member: CurrentMember) => {
  const ready = await editorialStorageReady();
  const sql = getSql();
  if (member.role === "admin") {
    const [account] = await sql`select can_manage_admins from public."user"
      where id = ${member.id} and role = 'admin' and email_verified and not blocked`;
    return { admin: Boolean(account), ready, manage: account?.can_manage_admins === true, roles: [] as EditorialRole[] };
  }
  const grants = ready ? await sql<{role: EditorialRole}[]>`select grant_row.role
    from public.editorial_role_grant grant_row
    join public."user" account on account.id = grant_row.user_id
    where account.id = ${member.id} and account.role = 'member' and account.email_verified and not account.blocked` : [];
  return { admin: false, ready, manage: false, roles: grants.map((grant) => grant.role) };
});

export async function requireEditorialMember(next: string) {
  const member = await getCurrentMember();
  if (!member) redirect(`/membros/entrar?next=${encodeURIComponent(next)}`);
  return { member, access: await editorialAccess(member) };
}

export async function requireEditorialCapability(capability: EditorialCapability) {
  const area = capability.split(".")[0];
  const { member, access } = await requireEditorialMember(`${editorialPath}/${area}`);
  if (!access.ready || !hasEditorialCapability(access, capability)) notFound();
  return member;
}

export async function requireEditorialManager() {
  const { access, member } = await requireEditorialMember(`${editorialPath}/acessos`);
  if (!access.manage) notFound();
  return { access, member };
}

export async function lockEditorialWriter(tx: postgres.TransactionSql, userId: string, area: EditorialArea) {
  const [actor] = await tx`select role, email_verified, blocked from public."user" where id = ${userId} for share`;
  if (!actor?.email_verified || actor.blocked) return false;
  if (actor.role === "admin") return true;
  if (actor.role !== "member") return false;
  const [grant] = await tx`select role from public.editorial_role_grant
    where user_id = ${userId} and role = ${editorialRole(area, "edit")} for share`;
  return Boolean(grant);
}

export async function listEditorialGrants() {
  const { access } = await requireEditorialManager();
  return access.ready ? getSql()<{userId: string; name: string; email: string; role: EditorialRole}[]>`
    select account.id as "userId", account.name, account.email, grant_row.role
    from public.editorial_role_grant grant_row
    join public."user" account on account.id = grant_row.user_id
    order by account.name, account.id, grant_row.role` : [];
}

export async function changeEditorialGrant(input: {
  actorId: string;
  area: EditorialArea;
  permission?: "edit" | "publish";
  target: { action: "grant"; email: string } | { action: "revoke"; userId: string };
}) {
  const { actorId, area, target } = input;
  const role = editorialRole(area, input.permission ?? "edit");
  return getSql().begin(async (tx) => {
    const [actor] = await tx`select id from public."user" where id = ${actorId} and role = 'admin'
      and can_manage_admins and email_verified and not blocked for share`;
    if (!actor) return "forbidden" as const;

    const matches = target.action === "grant" ? await tx`select id, role, blocked, email_verified
      from public."user" where lower(email) = lower(${target.email}) limit 2 for share` : [];
    const [account] = matches;
    if (target.action === "grant" && (
      matches.length !== 1 || account?.role !== "member" || account?.blocked || !account?.email_verified
    )) return "invalid_account" as const;

    const userId = String(target.action === "grant" ? account.id : target.userId);
    const changed = target.action === "grant" ? await tx`insert into public.editorial_role_grant (user_id, role, granted_by)
      values (${userId}, ${role}, ${actorId}) on conflict (user_id, role) do nothing returning user_id`
      : await tx`delete from public.editorial_role_grant where user_id = ${userId} and role = ${role} returning user_id`;
    if (!changed.length) return "unchanged" as const;
    await tx`insert into public.editorial_role_event (id, user_id, role, action, actor_id)
      values (${randomUUID()}, ${userId}, ${role}, ${target.action}, ${actorId})`;
    return "changed" as const;
  });
}
