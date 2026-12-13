import "server-only";
import { getSql } from "@/lib/members/db";
import { requireAdmin } from "./access";

export const PROFILES = "/admin/usuarios/perfis";
export type Area = "profile" | "radar" | "attendance" | "album" | "image";
export type Account = {
  id:string; image:string|null; name:string; email:string; username:string|null; bio:string|null;
  role:string; created:string; allowed:boolean; images:boolean;
};

// Access to basic account data does not imply access to private responses.
// Recheck the live admin grant and the member's explicit choice, even on media requests.
export async function openProfile(id: string, area: Area) {
  const admin = await requireAdmin(PROFILES);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return null;
  const [account] = await getSql()<Account[]>`
    with account as (
      select u.id, u.image, u.name, u.username, u.email, u.role, u.bio,
        (u.created_at at time zone 'America/Sao_Paulo')::date::text as created,
        coalesce(a.email_verified and a.can_manage_admins and not u.blocked
          and p.settings->'adminSharing'->(${area}::text)='true'::jsonb
          and (${area}::text <> 'image' or p.settings#>'{adminSharing,album}'='true'::jsonb),false) as allowed,
        coalesce(p.settings#>'{adminSharing,image}'='true'::jsonb,false) as images
      from "user" u join "user" a on a.id=${admin.id} and a.role='admin' and not a.blocked
      left join radar_preference p on p.user_id=u.id where u.id=${id}
    ), logged as (
      insert into member_profile_access(actor_id,member_id,area)
      select ${admin.id}, id, ${area} from account returning member_id
    ) select account.* from account join logged on account.id=logged.member_id`;
  return account ?? null;
}
