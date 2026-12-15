import { headers } from "next/headers";
import { getAuth } from "@/lib/members/auth";
import { notFound } from "next/navigation";
import { requireSignedInMember } from "@/lib/members/dal";
import { getSql } from "@/lib/members/db";
import { adminStyles as styles } from "@/components/admin/admin-ui";
import { ConfirmKey } from "./confirm-key";

export const dynamic = "force-dynamic";
export const metadata = {title:"Chaves de acesso", robots:{ index:false,follow:false }};
export default async function ConfirmAdminPage() {
  const member = await requireSignedInMember("/admin/confirmar",{allowRadarSetup:true});
  if (member.role!=="admin") notFound();
  const session = await getAuth().api.getSession({headers:await headers()});
  if (!session || session.user.id!==member.id) notFound();
  const [account] = await getSql()`select
      count(k.credential_id)::int as saved,count(k.tested_at)::int as tested,
      (select remaining from apogee_security.recovery_status where member_id=u.id) as remaining,
      exists(select from apogee_security.candidate(u.id,${session.session.id})) as pending
    from public."user" u left join apogee_security.admin_key k on k.member_id=u.id and k.revoked_at is null
    where u.id=${member.id} and u.email_verified and not u.blocked and u.role='admin' group by u.id`;
  if (!account) notFound();
  return <section className={styles.accessDenied}>
    <ConfirmKey username={member.username} saved={account.saved} tested={account.tested}
      remaining={account.remaining} pending={account.pending} />
  </section>;
}
