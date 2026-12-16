import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, CircleCheck, LockKeyhole, Play } from "lucide-react";
import { LockedMemberArea } from "@/components/members/locked-member-area";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { educationTracks, implementationChapterHref } from "@/lib/deliverables/education-tracks";
import { canOpenChapter, chapterReleased } from "@/lib/deliverables/implementation-access";
import { standaloneTeamBuyer } from "@/lib/deliverables/team-buyer";
import { COURSE_PATH } from "@/lib/billing/course-store";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { invoicePublished } from "@/lib/deliverables/invoice-package";
import { library } from "@/lib/courses/library";
import { inTeamTrack } from "@/lib/courses/catalog";
import { readTeamProgress } from "@/lib/deliverables/team-progress-store";
import { coursePercentage, modulePercentage, type TeamRecord } from "@/lib/deliverables/team-progress";
import { CourseMeter, ModuleMeter } from "@/app/membros/trilha/implementacao/progress";
import teamStyles from "./team.module.css";
import { TeamCourse } from "./team";
import { modules } from "./program";
import { LegacyTrackLink } from "../legacy-track-link";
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
  number: 2 | 3;
  title: string;
  modules: { id: string; title?: string }[];
};

const additionalChapters: AdditionalChapter[] = [
  {
    number: 2,
    title: "Crie sua equipe de funcionários IA",
    modules,
  },
  {
    number: 3,
    title: "Gerar NF com IA",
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

function ModuleList({ chapter, items, records, completed = false }: {
  records?: TeamRecord[];
  chapter: number;
  items: ModuleRow[];
  completed?: boolean;
}) {
  return (
    <ol className={styles.modules} role="list" aria-label={`Módulos do capítulo ${chapter}`}>
      {items.map((item, index) => {
        const number = index + 1;
        const firstGuide = chapter === 1 && number === 1;
        const progress = records && modulePercentage(records.find(row => row.module === number));
        const action = progress === 100 ? "Rever módulo" : item.action;
        return (
          <li key={item.href}>
            <span className={styles.number} aria-hidden="true">{number}</span>
            <div>
              <h3>
                <span className={item.title ? "sr-only" : undefined}>Módulo {number}{item.title && " · "}</span>
                {item.title}
              </h3>
              <p>{item.description}</p>
              {progress !== undefined && <ModuleMeter number={number} value={progress} />}
            </div>
            <Link href={item.href} target={item.target} prefetch={false} data-ap-button={firstGuide && !completed ? "primary" : "secondary"}>
              {firstGuide && completed ? "Revisar o guia" : action}
              {chapter > 1 && <span className="sr-only"> {number} do capítulo {chapter}</span>}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

type Activity = Awaited<ReturnType<typeof firstDeployActivity>>["activity"];

const project = { number: 1, title: FIRST_DEPLOY_GUIDE.chapterTitle } as const;
const chapters = [project, ...additionalChapters];
// Resolve the latest bookmark on the server, even if the index is still open on another device.
// A fragment can scroll back to the heading after TeamSession restores the reading position.
const resumeHref = track.href + "?modulo=equipe";

type CourseProgress = { records: TeamRecord[] | null };

function CourseSummary({ records, showAction = false }: CourseProgress & { showAction?: boolean }) {
  const value = records && coursePercentage(records);
  const completed = records?.filter(row => row.completed).length ?? 0;
  const meter = <CourseMeter value={value} completed={completed} />;
  if (!showAction) return <div className={styles.summary}>{meter}</div>;
  const resume = records?.[0];
  const label = !records ? "Abrir curso" : !resume ? "Começar curso" :
    (value === 100 ? "Rever" : "Continuar") + " no módulo " + resume.module;
  return <div className={teamStyles.entry}>
    {meter}
    <a href={resume ? resumeHref : resumeHref + "#modulo"} data-ap-button="primary">
      {label} <ArrowRight size={16} aria-hidden="true" />
    </a>
  </div>;
}

function ChapterIndex({ activity, role, records }: CourseProgress & { activity: Activity; role: string }) {
  return (
    <nav className={styles.chapters} aria-label="Capítulos da trilha">
      <LegacyTrackLink implementation />
      {chapters.map(chapter => {
        const { number, title } = chapter;
        const heading = <h2><span>Capítulo {number}</span> {title}</h2>;
        if (!canOpenChapter(number, role)) {
          return (
            <div key={number} className={styles.upcoming}>
              {heading}
              <span className={styles.status}><LockKeyhole size={16} aria-hidden="true" /> Em breve</span>
            </div>
          );
        }
        const chapterLink = (
          <Link key={number} className={styles.chapterLink} href={implementationChapterHref(number)} prefetch={false}>
            {heading}
            {number === 2 && <CourseSummary records={records} />}
            {!chapterReleased(number) && <span className={styles.preview}>Prévia administrativa · Em breve para assinantes</span>}
            {number === 1 && activity?.completed && (
              <span className={styles.completed}><CircleCheck size={18} aria-hidden="true" /> Atividade concluída</span>
            )}
            <ArrowRight size={22} aria-hidden="true" />
          </Link>
        );
        if (number !== 2 || !records?.length) return chapterLink;
        return (
          <div key={number} className={styles.resumable}>
            {chapterLink}
            <a className={styles.resume} href={resumeHref} data-ap-button="primary">
              <Play size={16} aria-hidden="true" /> Continuar de onde parou
            </a>
          </div>
        );
      })}
    </nav>
  );
}

function ProjectChapter({ activity }: { activity: Activity }) {
  const useGuideTitle = activity && [
    FIRST_DEPLOY_GUIDE.activityTitle,
    "3. Confira e decida o próximo passo",
  ].includes(activity.name);

  return (
    <article className={styles.chapter} id="capitulo-1">
      <h2 id={activity ? `atividade-${activity.id}` : undefined}>Capítulo 1 · {project.title}</h2>
      {activity ? <>
        <p>{useGuideTitle ? FIRST_DEPLOY_GUIDE.title : activity.name}</p>
        {activity.completed && <p className={styles.completed}><CircleCheck size={18} aria-hidden="true" /> Atividade concluída.</p>}
        <ModuleList chapter={1} items={guideModules} completed={activity.completed} />
      </> : <p>Nenhuma atividade disponível neste capítulo.</p>}
    </article>
  );
}

function ChapterModules({ chapter, hasInvoice, records }: CourseProgress & {
  chapter: AdditionalChapter; hasInvoice: boolean;
}) {
  const items = chapter.modules.map((item): ModuleRow => {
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
  });

  return (
    <article className={styles.chapter} id={`capitulo-${chapter.number}`}>
      <h2>Capítulo {chapter.number} · {chapter.title}</h2>
      {chapter.number === 2 && <CourseSummary records={records} showAction />}
      <ModuleList chapter={chapter.number} items={items} records={chapter.number === 2 && records ? records : undefined} />
    </article>
  );
}

async function courseSnapshot(memberId: string) {
  try {
    const records = await readTeamProgress(memberId);
    return { records, serverTime: Date.now() };
  } catch {
    // Keep the lessons available without replacing an unread bookmark.
    return { records: [], serverTime: 0 };
  }
}

type PageProps = { searchParams: Promise<{ capitulo?: string | string[]; modulo?: string | string[] }> };

export default async function ImplementationPage({ searchParams }: PageProps) {
  const { capitulo, modulo } = await searchParams;
  const selected = modulo === undefined ? chapters.find(c => String(c.number) === capitulo) : undefined;
  const chapter = additionalChapters.find(c => modulo === "equipe" ? c.number === 2 : c.modules.some(item => item.id === modulo));
  const requested = chapter ?? selected;
  const directory = modulo === undefined && capitulo === undefined;
  const next = chapter ? track.href + "?modulo=" + modulo : selected ? implementationChapterHref(selected.number) : track.href;
  const buyer = directory || requested?.number === 2 ? await standaloneTeamBuyer(next) : null;
  if (buyer && directory) redirect(implementationChapterHref(2));
  const { member, access, activity } = buyer
    ? { member: buyer, access: { allowed: false }, activity: null }
    : await firstDeployActivity(track.href);
  const allowed = access.allowed || (!!buyer && requested?.number === 2);
  const unavailable = requested && !canOpenChapter(requested.number, member.role);
  const showCourse = !requested || requested.number === 2;
  const { records, serverTime } = allowed && !unavailable && showCourse
    ? await courseSnapshot(member.id) : { records: [], serverTime: 0 };
  const id = modulo === "equipe" ? "equipe-" + (records[0]?.module ?? 1) : modulo;
  const index = chapter?.modules.findIndex(item => item.id === id) ?? -1;
  const item = chapter?.modules[index];
  const hasInvoice = access.allowed && !unavailable && requested?.number === 3 && await invoicePublished();
  if (item?.id === "nota-fiscal" && hasInvoice) redirect(invoiceHref);

  const teamIndex = allowed && !unavailable && chapter?.number === 2 ? index : -1;
  // Optional recordings must never gate the written course.
  const videos = teamIndex < 0 ? [] : await library()
    .then(({ lessons }) => lessons.filter(l => (buyer ? l.ready : inTeamTrack(l)) && l.module === teamIndex + 1))
    .catch(() => []);

  return (
    <MemberWorkspace member={member} current="implementacao" showProfilePrompt={!buyer}>
      {buyer ? (
        <header className={styles.banner} data-member-hero="implementacao">
          <div>
            <Link href={COURSE_PATH} prefetch={false}><ArrowLeft size={16} aria-hidden="true" /> Meu curso</Link>
            <h1 data-ap-title="">Equipe IA</h1>
          </div>
        </header>
      ) : <TrackHeader track="implementacao" backToChapters={access.allowed && !!(selected || unavailable)} />}
      {!allowed ? <LockedMemberArea kind="trilha" next={track.href} /> : unavailable ? (
        <article className={styles.empty}>
          <h2>Capítulo {requested.number} · {requested.title}</h2>
          <p>Este capítulo está em preparação. Você já pode acessar os três módulos de Equipe IA.</p>
          <Link href={implementationChapterHref(2)} data-ap-button="primary">Abrir Equipe IA</Link>
        </article>
      ) : teamIndex >= 0 ? (
        <TeamCourse buyer={!!buyer} serverTime={serverTime} records={records} index={teamIndex} memberId={member.id} videos={videos} />
      ) : chapter && item ? (
        <article className={styles.empty} id="modulo" tabIndex={-1}>
          <h2>Capítulo {chapter.number} · {chapter.title}</h2>
          <h3>{item.title ?? `Módulo ${index + 1}`}</h3>
          <p className={styles.availability}>Conteúdo pendente</p>
          <p>O material deste módulo aparecerá aqui assim que for publicado.</p>
          <a href={implementationChapterHref(chapter.number)} data-ap-button="secondary">
            <ArrowLeft size={17} aria-hidden="true" /> Voltar ao capítulo {chapter.number}
          </a>
        </article>
      ) : selected && selected.number !== 1 ? (
        <ChapterModules records={serverTime ? records : null} chapter={selected} hasInvoice={hasInvoice} />
      ) : selected ? <ProjectChapter activity={activity} /> : <ChapterIndex activity={activity} role={member.role} records={serverTime ? records : null} />}
    </MemberWorkspace>
  );
}
