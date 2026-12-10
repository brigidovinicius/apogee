"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { changeEditorialGrant, editorialPath, requireEditorialManager } from "@/lib/editorial/access";
import { editorialArea } from "@/lib/editorial/permissions";

export async function manageEditorialAccess(form: FormData) {
  const { member, access } = await requireEditorialManager();
  if (!access.ready) notFound();
  const area = editorialArea(form.get("area"));
  const action = form.get("action");
  const permission = form.get("permission");
  if (!area || (action !== "grant" && action !== "revoke") || (permission !== "edit" && permission !== "publish")) notFound();
  const value = form.get(action === "grant" ? "email" : "userId");
  const result = action === "grant" ? z.email().max(320).safeParse(typeof value === "string" ? value.trim() : value)
    : z.string().min(1).max(256).safeParse(value);
  if (!result.success) redirect(`${editorialPath}/acessos?resultado=invalid_account`);

  const status = await changeEditorialGrant({
    actorId: member.id,
    area,
    permission,
    target: action === "grant" ? { action, email: result.data } : { action, userId: result.data },
  });
  if (status === "forbidden") notFound();
  revalidatePath(editorialPath);
  redirect(`${editorialPath}/acessos?resultado=${status}`);
}
