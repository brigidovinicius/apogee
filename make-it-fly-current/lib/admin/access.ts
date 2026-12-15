import "server-only";
import { redirect } from "next/navigation";
import { observe } from "@/lib/security/events";
import { getCurrentMember, type CurrentMember } from "@/lib/members/dal";

/**
 * Admin pages repeat this check before reading any operational data. The proxy
 * only avoids unnecessary rendering when there is no session cookie.
 */
export async function requireAdmin(next = "/admin"): Promise<CurrentMember> {
  const member = await getCurrentMember();

  if (!member) {
    redirect(`/membros/entrar?next=${encodeURIComponent(next)}`);
  }

  if (member.adminNeedsVerification) redirect("/admin/confirmar");
  if (member.role !== "admin") {
    await observe("admin_denied",{actor:member.id});
    redirect("/admin/acesso-negado");
  }

  return member;
}
