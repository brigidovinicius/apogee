import { AreaIcon } from "@/components/site/area-icon";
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
        <MemberPageHero
          area="trilha"
          title="Trilhas para criar com IA"
          summary="Uma trilha para entender os fundamentos da IA. Outra para planejar, testar e publicar seu primeiro projeto web."
        />
        <section className={learning.section} aria-labelledby="aprendizagem">
          <h2 id="aprendizagem" className={learning.trackTitle} data-ap-title="" tabIndex={-1}>
            <AreaIcon area="trilha" />
            Trilha de Aprendizagem
          </h2>
          <p className={learning.trackIntro}>
            Pense em uma tarefa do seu projeto. Onde a IA pode ajudar e como você vai conferir o resultado?
          </p>
          <div className={learning.lessonAvailability} data-ap-section="tonal">
            <p>As primeiras aulas ainda não foram publicadas.</p>
            {activity ? (
              <a href="#implementacao" data-ap-button="secondary">Ver módulos de implementação</a>
            ) : (
              <Link href="/membros" data-ap-button="secondary">Voltar à minha comunidade</Link>
            )}
          </div>
        </section>
        <section className={learning.section} aria-labelledby="implementacao">
          <h2 id="implementacao" className={learning.trackTitle} data-ap-title="" tabIndex={-1}>
            <AreaIcon area="implementacao" />
            Trilha de Implementação
          </h2>
          <article className={learning.card} data-ap-card="" id={activity && `atividade-${activity.id}`}>
            <h3>Capítulo 1 · {FIRST_DEPLOY_GUIDE.chapterTitle}</h3>
            {activity ? <>
              <p>{[FIRST_DEPLOY_GUIDE.activityTitle, "3. Confira e decida o próximo passo"].includes(activity.name)
                ? FIRST_DEPLOY_GUIDE.title : activity.name}</p>
              <section className={learning.guideModule}>
                <div>
                  <h4>Módulo 1 · Caixa de PRD</h4>
                  <p>Defina como iniciar sua solução. Identifique o público, a primeira tarefa e o critério de aceite. Gere e baixe o PRD.</p>
                </div>
                <Link href={FIRST_DEPLOY_GUIDE.memberHref} data-ap-button="primary">Criar meu PRD</Link>
              </section>
              <section className={learning.guideModule}>
                <div>
                  <h4>Módulo 2 · Infraestrutura web</h4>
                  <p>Configure o Git e o GitHub, teste no seu computador e prepare a hospedagem, o domínio e o HTTPS.</p>
                </div>
                <Link href={FIRST_DEPLOY_GUIDE.memberHref + "#infraestrutura"} data-ap-button="secondary">Configurar infraestrutura</Link>
              </section>
              <section className={learning.guideModule}>
                <div>
                  <h4>Módulo 3 · Como deployar seu projeto</h4>
                  <p>Coloque a primeira versão no ar, publique novas alterações e aprenda a voltar à versão anterior se uma publicação falhar.</p>
                </div>
                <Link href={FIRST_DEPLOY_GUIDE.memberHref + "#valide-entrega"} data-ap-button="secondary">Aprender a fazer deploy</Link>
              </section>
              {activity.completed && <p>Atividade concluída.</p>}
            </> : <p>Nenhuma atividade disponível neste capítulo.</p>}
          </article>
          <article className={learning.card} data-ap-card="">
            <h3>Capítulo 2 · Crie sua equipe de funcionários</h3>
            <p>Os três módulos ainda não foram publicados.</p>
            <ul>
              <li>Módulo 1</li>
              <li>Módulo 2</li>
              <li>Módulo 3</li>
            </ul>
          </article>
          <article className={learning.card} data-ap-card="">
            <h3>Capítulo 3 · Gerar NF com IA</h3>
            <p>Módulo único sobre geração de nota fiscal com IA. Conteúdo ainda não publicado.</p>
          </article>
        </section>
      </div>
    </MemberWorkspace>
  );
}
