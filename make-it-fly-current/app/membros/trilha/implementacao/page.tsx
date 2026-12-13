import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { LockedMemberArea } from "@/components/members/locked-member-area";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { educationTracks } from "@/lib/deliverables/education-tracks";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { TrackHeader } from "../track-header";
import styles from "../tracks.module.css";

const track = educationTracks.implementacao;

export const metadata: Metadata = {
  title: track.name,
  robots: { index: false, follow: false },
};

const modules = [
  {
    title: "Defina a primeira entrega no PRD",
    description: "Defina quem vai usar o projeto, a primeira tarefa e como testá-la. Baixe o documento de requisitos (PRD).",
    href: FIRST_DEPLOY_GUIDE.memberHref,
    action: "Criar meu PRD",
  },
  {
    title: "Prepare a infraestrutura web",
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

export default async function ImplementationPage() {
  const { member, access, activity } = await firstDeployActivity(track.href);
  const useGuideTitle = activity && [
    FIRST_DEPLOY_GUIDE.activityTitle,
    "3. Confira e decida o próximo passo",
  ].includes(activity.name);

  return (
    <MemberWorkspace member={member} current="trilha">
      <TrackHeader track="implementacao" />
      {!access.allowed ? <LockedMemberArea kind="trilha" next={track.href} /> : <>
        <article className={styles.chapter} id={activity ? `atividade-${activity.id}` : undefined}>
          <h2>Capítulo 1 · {FIRST_DEPLOY_GUIDE.chapterTitle}</h2>
          {activity ? <>
            <p>{useGuideTitle ? FIRST_DEPLOY_GUIDE.title : activity.name}</p>
            {activity.completed && <p className={styles.completed}><CircleCheck size={18} aria-hidden="true" /> Atividade concluída.</p>}
            <ol className={styles.modules} role="list" aria-label="Módulos do capítulo 1">
              {modules.map((item, index) => (
                <li key={item.href}>
                  <span className={styles.number} aria-hidden="true">{index + 1}</span>
                  <div>
                    <h3><span className="sr-only">Módulo {index + 1} · </span>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                  <Link href={item.href} prefetch={false} data-ap-button={index === 0 && !activity.completed ? "primary" : "secondary"}>
                    {index === 0 && activity.completed ? "Revisar o guia" : item.action} <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ol>
          </> : <p>Nenhuma atividade disponível neste capítulo.</p>}
        </article>
        <section className={styles.upcoming} data-ap-section="tonal" aria-labelledby="unpublished">
          <h2 id="unpublished">Capítulos ainda não publicados</h2>
          <article>
            <h3>Capítulo 2 · Crie sua equipe de funcionários</h3>
            <ul><li>Módulo 1</li><li>Módulo 2</li><li>Módulo 3</li></ul>
          </article>
          <article>
            <h3>Capítulo 3 · Gerar NF com IA</h3>
            <p>Módulo único</p>
          </article>
        </section>
      </>}
    </MemberWorkspace>
  );
}
