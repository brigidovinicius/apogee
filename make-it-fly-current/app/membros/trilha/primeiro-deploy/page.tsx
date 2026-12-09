import { notFound } from "next/navigation";
import { FirstDeployMaterial } from "@/components/community/first-deploy/material";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { FirstDeployProgress } from "./progress";

export const metadata = { title: FIRST_DEPLOY_GUIDE.title, robots: { index: false, follow: false } };

export default async function MemberFirstDeployPage() {
  const { member, activity } = await firstDeployActivity(FIRST_DEPLOY_GUIDE.memberHref);
  if (!activity) notFound();

  return <MemberWorkspace member={member} current="trilha">
    <FirstDeployMaterial backHref={`/membros/trilha#atividade-${activity.id}`} showCompletionLink>
      <p>Marque a conclusão na Apogee quando tiver conferido a primeira jornada do seu projeto.</p>
      <FirstDeployProgress completed={activity.completed} />
    </FirstDeployMaterial>
  </MemberWorkspace>;
}
