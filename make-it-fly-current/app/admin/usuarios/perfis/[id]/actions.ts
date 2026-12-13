"use server";

import { revalidatePath } from "next/cache";
import { getSql } from "@/lib/members/db";
import { requireAdmin } from "@/lib/admin/access";
import { PROFILES } from "@/lib/admin/profile-access";

export async function verifyCheckin(id:string, record:string, confirm:boolean, data:FormData) {
  const admin = await requireAdmin(PROFILES);
  if (typeof id !== "string" || typeof record !== "string" || !/^[\w-]{1,128}$/.test(id)
    || !/^[a-f0-9-]{36}$/.test(record) || typeof confirm !== "boolean" || data.get("reviewed") !== "yes") {
    throw Error("Confira a lista de presença da organização.");
  }
  const result = await getSql()`
    with updated as (
      update member_participation r set confirmed_at=case when ${confirm} then now() else null end,
        confirmed_by=case when ${confirm} then ${admin.id}::text else null end
      from "user" a,"user" m,radar_preference p
      where r.id=${record}::uuid and r.user_id=${id} and m.id=r.user_id and not m.blocked
        and p.user_id=m.id and p.settings#>'{adminSharing,attendance}'='true'::jsonb
        and a.id=${admin.id} and a.role='admin' and a.email_verified and a.can_manage_admins
        and not a.blocked and a.id<>m.id and (r.confirmed_at is null)=${confirm}
      returning r.user_id
    ) insert into member_profile_access(actor_id,member_id,area)
    select ${admin.id},user_id,${confirm ? "confirm":"unconfirm"} from updated returning id`;
  if (!result.length) throw Error("Participação indisponível. Atualize a ficha.");
  revalidatePath(PROFILES + "/" + id);
  revalidatePath(PROFILES);
  revalidatePath("/membros/minha-atividade");
}
