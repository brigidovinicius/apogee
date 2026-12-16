import { implementationChapterHref } from "@/lib/deliverables/education-tracks";
import { canOpenChapter } from "@/lib/deliverables/implementation-access";
import { notFound, redirect } from "next/navigation";
import { FirstDeployMaterial } from "@/components/community/first-deploy/material";
import { LockedMemberArea } from "@/components/members/locked-member-area";
import { TrackHeader } from "../track-header";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { FirstDeployProgress } from "./progress";

export const metadata = { title: FIRST_DEPLOY_GUIDE.title, robots: { index: false, follow: false } };

export default async function MemberFirstDeployPage() {
  const { member, access, activity } = await firstDeployActivity(FIRST_DEPLOY_GUIDE.memberHref);
  if (!access.allowed) {
    return <MemberWorkspace member={member} current="implementacao">
      <TrackHeader track="implementacao" />
      <LockedMemberArea kind="trilha" next={FIRST_DEPLOY_GUIDE.memberHref} />
    </MemberWorkspace>;
  }
  if (!canOpenChapter(1, member.role)) redirect(implementationChapterHref(1));
  if (!activity) notFound();

  return <MemberWorkspace member={member} current="implementacao">
    <FirstDeployMaterial backHref={`${implementationChapterHref(1)}#atividade-${activity.id}`} showCompletionLink>
      <p>Depois dos três módulos, confira se a primeira tarefa funciona no endereço publicado como você definiu no PRD e marque a atividade como concluída.</p>
      <FirstDeployProgress completed={activity.completed} />
    </FirstDeployMaterial>
  </MemberWorkspace>;
}
