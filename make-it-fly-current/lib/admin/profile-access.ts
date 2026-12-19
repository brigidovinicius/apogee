import "server-only";
import { getSql } from "@/lib/members/db";
import { requireAdmin } from "./access";

export const PROFILES = "/admin/usuarios/perfis";
export type Area = "profile" | "radar" | "attendance" | "album" | "image" | "journey";
export type Account = {
  id:string; image:string|null; name:string; email:string; username:string|null; bio:string|null;
  role:string; created:string; allowed:boolean; blocked:boolean;
};

// Access to basic account data does not imply access to private responses.
// Check the current management grant and log every section, including individual images.
export async function openProfile(id: string, area: Area) {
  const admin = await requireAdmin(PROFILES);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return null;
  const [account] = await getSql()<Account[]>`
    with account as (
      select u.id, u.image, u.name, u.username, u.email, u.role, u.blocked,
        case when a.email_verified and a.can_manage_admins and not u.blocked and ${area}::text='profile'
          then u.bio end as bio,
        (u.created_at at time zone 'America/Sao_Paulo')::date::text as created,
        coalesce(a.email_verified and a.can_manage_admins and not u.blocked,false) as allowed
      from "user" u join "user" a on a.id=${admin.id} and a.role='admin' and not a.blocked
      where u.id=${id}
    ), logged as (
      insert into member_profile_access(actor_id,member_id,area)
      select ${admin.id}, id, ${area} from account returning member_id
    ) select account.* from account join logged on account.id=logged.member_id`;
  return account ?? null;
}
