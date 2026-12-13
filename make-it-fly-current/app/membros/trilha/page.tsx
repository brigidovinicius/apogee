import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, CheckCircle2, Clock3 } from "lucide-react";
import { MemberPageHero } from "@/components/members/member-page-hero";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { AreaIcon } from "@/components/site/area-icon";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import styles from "./trilha.module.css";

export const metadata: Metadata = {
  title: "Educação",
  robots: { index: false, follow: false },
};

const modules = [
  {
    title: "Defina a primeira entrega do seu projeto",
    description: "Defina o público, a primeira tarefa e como testar se ela funciona. Gere e baixe o documento de requisitos (PRD).",
    href: FIRST_DEPLOY_GUIDE.memberHref,
    action: "Criar meu PRD",
  },
  {
    title: "Prepare o ambiente de desenvolvimento",
    description: "Salve o código no GitHub, teste o projeto no seu computador e escolha onde hospedar o site.",
    href: FIRST_DEPLOY_GUIDE.memberHref + "#infraestrutura",
    action: "Ver infraestrutura",
  },
  {
    title: "Coloque seu projeto no ar",
    description: "Publique a primeira versão, teste o site pelo endereço público e aprenda a restaurar a versão anterior.",
    href: FIRST_DEPLOY_GUIDE.memberHref + "#valide-entrega",
    action: "Ver como publicar",
  },
];

export default async function LearningPage() {
  const { member, activity } = await firstDeployActivity("/membros/trilha");
  const useGuideTitle = activity && [
    FIRST_DEPLOY_GUIDE.activityTitle,
    "3. Confira e decida o próximo passo",
  ].includes(activity.name);

  return (
    <MemberWorkspace member={member} current="trilha">
      <div className={styles.tracks}>
        <MemberPageHero area="trilha" title="Trilhas para criar com IA">
          <nav className={styles.index} aria-label="Trilhas">
            <a href="#aprendizagem" data-ap-button="secondary">
              Aprendizagem <ArrowDown size={17} aria-hidden="true" />
            </a>
            <a href="#implementacao" data-ap-button="secondary">
              Implementação <ArrowDown size={17} aria-hidden="true" />
            </a>
          </nav>
        </MemberPageHero>

        <section className={styles.learning} aria-labelledby="aprendizagem">
          <div>
            <h2 id="aprendizagem" className={styles.trackTitle} data-ap-title="" tabIndex={-1}>
              <AreaIcon area="trilha" />
              Trilha de Aprendizagem
            </h2>
            <p className={styles.intro}>Dê à IA uma tarefa, explique o contexto e mostre um exemplo da resposta que você espera.</p>
            <p className={styles.status}><Clock3 aria-hidden="true" size={16} /> Aulas sobre os fundamentos da IA em preparação</p>
          </div>
          {activity ? (
            <a href="#implementacao" data-ap-button="primary">
              Ver módulos práticos <ArrowDown size={18} aria-hidden="true" />
            </a>
          ) : (
            <Link href="/membros" data-ap-button="primary">Voltar à minha comunidade</Link>
          )}
        </section>

        <section aria-labelledby="implementacao">
          <h2 id="implementacao" className={styles.trackTitle} data-ap-title="" tabIndex={-1}>
            <AreaIcon area="implementacao" />
            Trilha de Implementação
          </h2>
          <article className={styles.chapter} data-ap-card="" id={activity && `atividade-${activity.id}`}>
            <header className={styles.chapterHeader}>
              <h3>
                <span>Capítulo 1</span>
                {useGuideTitle ? FIRST_DEPLOY_GUIDE.title : activity?.name ?? FIRST_DEPLOY_GUIDE.chapterTitle}
              </h3>
              {activity?.completed && (
                <p className={styles.status}><CheckCircle2 aria-hidden="true" size={17} /> Atividade concluída</p>
              )}
            </header>
            {activity ? (
              <ol className={styles.modules} role="list">
                {modules.map((item, index) => (
                  <li key={item.href}>
                    <div>
                      <h4>
                        <span className={styles.number}><span className="sr-only">Módulo </span>{index + 1}</span>
                        {item.title}
                      </h4>
                      <p>{item.description}</p>
                    </div>
                    <Link href={item.href} data-ap-button={index === 0 && !activity.completed ? "primary" : "secondary"}>
                      {index === 0 && activity.completed ? "Revisar o guia" : item.action}
                      <ArrowRight size={18} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className={styles.empty}>Nenhuma atividade disponível neste capítulo.</p>
            )}
          </article>
          <article className={styles.upcoming}>
            <h3><span>Capítulo 2</span>Monte sua equipe</h3>
            <p className={styles.status}><Clock3 aria-hidden="true" size={16} /> 3 módulos em preparação</p>
          </article>
          <article className={styles.upcoming}>
            <h3><span>Capítulo 3</span>Gere notas fiscais com IA</h3>
            <p className={styles.status}><Clock3 aria-hidden="true" size={16} /> 1 módulo em preparação</p>
          </article>
        </section>
      </div>
    </MemberWorkspace>
  );
}
