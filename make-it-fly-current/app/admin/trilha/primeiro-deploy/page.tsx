import { FirstDeployMaterial } from "@/components/community/first-deploy/material";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { requireAdmin } from "@/lib/members/dal";

export const dynamic = "force-dynamic";
export const metadata = { title: FIRST_DEPLOY_GUIDE.title, robots: { index: false, follow: false } };

export default async function FirstDeployPage() {
  await requireAdmin(FIRST_DEPLOY_GUIDE.href);

  return <FirstDeployMaterial backHref={`/admin/trilha#atividade-${FIRST_DEPLOY_GUIDE.activityId}`}>
    <p>Prévia editorial da atividade. Os membros registram a conclusão pela área de aprendizagem.</p>
  </FirstDeployMaterial>;
}
