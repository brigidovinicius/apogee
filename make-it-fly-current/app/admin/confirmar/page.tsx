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
  const [account] = await getSql()`select
      count(k.credential_id)::int as saved,count(k.tested_at)::int as tested
    from public."user" u left join apogee_security.admin_key k on k.member_id=u.id and k.revoked_at is null
    where u.id=${member.id} and u.email_verified and not u.blocked and u.role='admin' group by u.id`;
  if (!account) notFound();
  return <section className={styles.accessDenied}>
    <ConfirmKey username={member.username} saved={account.saved} tested={account.tested} />
  </section>;
}
