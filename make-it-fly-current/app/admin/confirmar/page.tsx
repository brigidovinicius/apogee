import { notFound } from "next/navigation";
import { requireSignedInMember } from "@/lib/members/dal";
import { adminStyles as styles } from "@/components/admin/admin-ui";
import { ConfirmKey } from "./confirm-key";

export const dynamic = "force-dynamic";
export default async function ConfirmAdminPage() {
  const member = await requireSignedInMember("/admin/confirmar",{allowRadarSetup:true});
  if (member.role !== "admin" && !member.adminNeedsVerification) notFound();
  return <section className={styles.accessDenied}><ConfirmKey /></section>;
}
