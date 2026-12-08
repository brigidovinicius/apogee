import { MemberPageHero } from "@/components/members/member-page-hero";
import type { Metadata } from "next";
import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import styles from "@/components/members/members.module.css";
import learning from "@/components/community/deliverables.module.css";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";

export const metadata: Metadata = {
  title: "Trilha de Aprendizagem",
  robots: { index: false, follow: false },
};

export default async function LearningPage() {
  const { member, activity } = await firstDeployActivity("/membros/trilha");

  return (
    <MemberWorkspace member={member} current="trilha">
      <div className={styles.container}>
        <MemberPageHero area="trilha" title="Trilha de Aprendizagem" summary="Prepare sua primeira entrega e teste o projeto antes de publicar." />
        {activity ? <article className={learning.card} data-ap-card="" id={`atividade-${activity.id}`}>
          <h2>{activity.name}</h2>
          <p>Defina a primeira entrega, escolha a infraestrutura e teste seu projeto. O guia inclui um roteiro de checkout com Stripe para projetos com cobrança.</p>
          <Link href={FIRST_DEPLOY_GUIDE.memberHref} data-ap-button="primary">{FIRST_DEPLOY_GUIDE.title}</Link>
          {activity.completed && <p>Atividade concluída.</p>}
        </article> : <p>Nenhuma atividade disponível.</p>}
      </div>
    </MemberWorkspace>
  );
}
