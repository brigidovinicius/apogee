import "server-only";
import { getSql } from "@/lib/members/db";

export type Identity = { id: string; sessionId: string };

export async function verifiedAdmin({ id, sessionId }: Identity, fresh = false) {
  const sql = getSql();
  const [grant] = await sql`update apogee_security.verified v set last_seen=now()
    from apogee_security.admin_key k, public."user" u, public.session s
    where v.member_id=${id} and v.session_id=${sessionId}
      and k.credential_id=v.credential_id and k.member_id=v.member_id and k.revoked_at is null
      and u.id=v.member_id and u.role='admin' and not u.blocked and u.email_verified
      and s.id=v.session_id and s.user_id=v.member_id and s.expires_at>now()
      and v.verified_at>now()-interval '8 hours' and v.last_seen>now()-interval '15 minutes'
      and (not ${fresh}::boolean or v.verified_at>now()-interval '5 minutes')
    returning v.verified_at`;
  return grant ? new Date(grant.verified_at).getTime() : null;
}
