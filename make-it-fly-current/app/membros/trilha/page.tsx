import { MemberPageHero } from "@/components/members/member-page-hero";
import type { Metadata } from "next";
import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import styles from "@/components/members/members.module.css";
import learning from "@/components/community/deliverables.module.css";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";

export const metadata: Metadata = {
  title: "Educação",
  robots: { index: false, follow: false },
};

export default async function LearningPage() {
  const { member, activity } = await firstDeployActivity("/membros/trilha");

  return (
    <MemberWorkspace member={member} current="trilha">
      <div className={styles.container}>
        <MemberPageHero area="trilha" title="Educação" summary="Escolha uma trilha para estudar os fundamentos ou colocar seu projeto em prática." />
        <section className={learning.section} aria-labelledby="aprendizagem">
          <h2 id="aprendizagem">Trilha de Aprendizagem</h2>
          <p>Ainda não há aulas publicadas nesta trilha.</p>
        </section>
        <section className={learning.section} aria-labelledby="implementacao">
          <h2 id="implementacao">Trilha de Implementação</h2>
          {activity ? <article className={learning.card} data-ap-card="" id={`atividade-${activity.id}`}>
            <h3>{activity.name === "3. Confira e decida o próximo passo" ? FIRST_DEPLOY_GUIDE.activityTitle : activity.name}</h3>
            <p>{FIRST_DEPLOY_GUIDE.title}</p>
            <section className={learning.guideModule}>
              <div>
                <h4>Módulo 1 · PRD</h4>
                <p>Defina quem vai usar o projeto, a primeira tarefa e como saber se ela funcionou. Gere e baixe o documento de requisitos do produto (PRD).</p>
              </div>
              <Link href={FIRST_DEPLOY_GUIDE.memberHref} data-ap-button="primary">Criar meu PRD</Link>
            </section>
            <section className={learning.guideModule}>
              <div>
                <h4>Módulo 2 · Infraestrutura web</h4>
                <p>Configure o Git e o GitHub, teste no seu computador e prepare a VPS, o domínio e o HTTPS. Se o projeto tiver cobrança, teste o checkout com Stripe.</p>
              </div>
              <Link href={FIRST_DEPLOY_GUIDE.memberHref + "#infraestrutura"} data-ap-button="secondary">Configurar infraestrutura</Link>
            </section>
            {activity.completed && <p>Atividade concluída.</p>}
          </article> : <p>Nenhuma atividade disponível.</p>}
        </section>
      </div>
    </MemberWorkspace>
  );
}
