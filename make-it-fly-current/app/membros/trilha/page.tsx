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
          <h2>{activity.name === "3. Confira e decida o próximo passo" ? FIRST_DEPLOY_GUIDE.activityTitle : activity.name}</h2>
          <p>{FIRST_DEPLOY_GUIDE.title}</p>
          <section className={learning.guideModule}>
            <div>
              <h3>Módulo 1 · PRD</h3>
              <p>Defina quem vai usar o projeto, a primeira tarefa e como saber se ela funcionou. Gere e baixe o documento de requisitos do produto (PRD).</p>
            </div>
            <Link href={FIRST_DEPLOY_GUIDE.memberHref} data-ap-button="primary">Criar meu PRD</Link>
          </section>
          <section className={learning.guideModule}>
            <div>
              <h3>Módulo 2 · Infraestrutura web</h3>
              <p>Configure o Git e o GitHub, teste no seu computador e prepare a VPS, o domínio e o HTTPS. Se o projeto tiver cobrança, teste o checkout com Stripe.</p>
            </div>
            <Link href={FIRST_DEPLOY_GUIDE.memberHref + "#infraestrutura"} data-ap-button="secondary">Configurar infraestrutura</Link>
          </section>
          {activity.completed && <p>Atividade concluída.</p>}
        </article> : <p>Nenhuma atividade disponível.</p>}
      </div>
    </MemberWorkspace>
  );
}
