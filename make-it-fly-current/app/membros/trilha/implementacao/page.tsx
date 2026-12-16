import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, CircleCheck } from "lucide-react";
import { LockedMemberArea } from "@/components/members/locked-member-area";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { educationTracks } from "@/lib/deliverables/education-tracks";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { invoicePublished } from "@/lib/deliverables/invoice-package";
import { library } from "@/lib/courses/library";
import { inTeamTrack } from "@/lib/courses/catalog";
import { TeamCourse } from "./team";
import { modules } from "./program";
import { TrackHeader } from "../track-header";
import styles from "../tracks.module.css";

const track = educationTracks.implementacao;
const invoiceHref = "/membros/trilha/nota-fiscal/aula";

export const metadata: Metadata = {
  title: track.name,
  robots: { index: false, follow: false },
};

const guideModules = [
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

type AdditionalChapter = {
  number: number;
  title: string;
  shortTitle: string;
  modules: { id: string; title?: string }[];
};

const additionalChapters: AdditionalChapter[] = [
  {
    number: 2,
    title: "Crie sua equipe de funcionários IA",
    shortTitle: "Equipe",
    modules,
  },
  {
    number: 3,
    title: "Gerar NF com IA",
    shortTitle: "Nota fiscal",
    modules: [{ id: "nota-fiscal", title: "Nota fiscal de serviço" }],
  },
];

type ModuleRow = {
  title?: string;
  description: string;
  href: string;
  action: string;
  target?: "_top";
};

function ModuleList({ chapter, items, completed = false }: {
  chapter: number;
  items: ModuleRow[];
  completed?: boolean;
}) {
  return (
    <ol className={styles.modules} role="list" aria-label={`Módulos do capítulo ${chapter}`}>
      {items.map((item, index) => {
        const number = index + 1;
        const firstGuide = chapter === 1 && number === 1;
        return (
          <li key={item.href}>
            <span className={styles.number} aria-hidden="true">{number}</span>
            <div>
              <h3>
                <span className={item.title ? "sr-only" : undefined}>Módulo {number}{item.title && " · "}</span>
                {item.title}
              </h3>
              <p>{item.description}</p>
            </div>
            <Link href={item.href} target={item.target} prefetch={false} data-ap-button={firstGuide && !completed ? "primary" : "secondary"}>
              {firstGuide && completed ? "Revisar o guia" : item.action}
              {chapter > 1 && <span className="sr-only"> {number} do capítulo {chapter}</span>}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function Chapters({ activity, hasInvoice }: {
  activity: Awaited<ReturnType<typeof firstDeployActivity>>["activity"];
  hasInvoice: boolean;
}) {
  const useGuideTitle = activity && [
    FIRST_DEPLOY_GUIDE.activityTitle,
    "3. Confira e decida o próximo passo",
  ].includes(activity.name);

  return (
    <>
      <nav className={styles.chapters} aria-label="Capítulos da trilha">
        <a href="#capitulo-1"><span className="sr-only">Capítulo </span>1 · Projeto</a>
        {additionalChapters.map(chapter => (
          <a key={chapter.number} href={`#capitulo-${chapter.number}`}>
            <span className="sr-only">Capítulo </span>{chapter.number} · {chapter.shortTitle}
          </a>
        ))}
      </nav>
      <article className={styles.chapter} id="capitulo-1">
        <h2 id={activity ? `atividade-${activity.id}` : undefined}>Capítulo 1 · {FIRST_DEPLOY_GUIDE.chapterTitle}</h2>
        {activity ? <>
          <p>{useGuideTitle ? FIRST_DEPLOY_GUIDE.title : activity.name}</p>
          {activity.completed && <p className={styles.completed}><CircleCheck size={18} aria-hidden="true" /> Atividade concluída.</p>}
          <ModuleList chapter={1} items={guideModules} completed={activity.completed} />
        </> : <p>Nenhuma atividade disponível neste capítulo.</p>}
      </article>
      {additionalChapters.map(chapter => (
        <article key={chapter.number} className={styles.chapter} id={`capitulo-${chapter.number}`}>
          <h2>Capítulo {chapter.number} · {chapter.title}</h2>
          <ModuleList chapter={chapter.number} items={chapter.modules.map((item): ModuleRow => {
            if (item.id === "nota-fiscal" && hasInvoice) {
              return {
                title: item.title,
                description: "Assista à aula ou siga o guia escrito. Consulte os recursos enquanto realiza a tarefa.",
                href: invoiceHref,
                action: "Acessar aula",
                target: "_top",
              };
            }
            return {
              title: item.title,
              description: modules.find(module => module.id === item.id)?.description ?? "Conteúdo pendente",
              href: `${track.href}?modulo=${item.id}#modulo`,
              action: "Abrir módulo",
            };
          })} />
        </article>
      ))}
    </>
  );
}

type PageProps = { searchParams: Promise<{ modulo?: string | string[] }> };

export default async function ImplementationPage({ searchParams }: PageProps) {
  const { member, access, activity } = await firstDeployActivity(track.href);
  const { modulo: id } = await searchParams;
  const chapter = additionalChapters.find(chapter => chapter.modules.some(item => item.id === id));
  const index = chapter?.modules.findIndex(item => item.id === id) ?? -1;
  const item = chapter?.modules[index];
  const hasInvoice = access.allowed && (!item || item.id === "nota-fiscal") && await invoicePublished();
  if (item?.id === "nota-fiscal" && hasInvoice) redirect(invoiceHref);

  const teamIndex = access.allowed ? modules.findIndex(module => module.id === id) : -1;
  // Optional recordings must never gate the written course.
  const videos = teamIndex < 0 ? [] : await library()
    .then(({ lessons }) => lessons.filter(l => inTeamTrack(l) && l.module === teamIndex + 1))
    .catch(() => []);

  return (
    <MemberWorkspace member={member} current="implementacao">
      <TrackHeader track="implementacao" />
      {!access.allowed ? <LockedMemberArea kind="trilha" next={track.href} /> : teamIndex >= 0 ? (
        <TeamCourse index={teamIndex} memberId={member.id} videos={videos} />
      ) : chapter && item ? (
        <article className={styles.empty} id="modulo" tabIndex={-1}>
          <h2>Capítulo {chapter.number} · {chapter.title}</h2>
          <h3>{item.title ?? `Módulo ${index + 1}`}</h3>
          <p className={styles.availability}>Conteúdo pendente</p>
          <p>O material deste módulo aparecerá aqui assim que for publicado.</p>
          {/* Native navigation prevents the router from appending a second fragment to a bookmarked chapter. */}
          <a href={`${track.href}#capitulo-${chapter.number}`} data-ap-button="secondary">
            <ArrowLeft size={17} aria-hidden="true" /> Voltar ao capítulo {chapter.number}
          </a>
        </article>
      ) : <Chapters activity={activity} hasInvoice={hasInvoice} />}
    </MemberWorkspace>
  );
}
