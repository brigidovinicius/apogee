import { implementationChapterHref } from "@/lib/deliverables/education-tracks";
import Link from "next/link";
import { redirect } from "next/navigation";
import { needsRadarSetup, radarSetupPath } from "@/lib/members/radar-onboarding";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { MemberPageHero } from "@/components/members/member-page-hero";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { CommunityResourceCards } from "@/components/community/community-resource-cards";
import { courseAccess, COURSE_PATH } from "@/lib/billing/course-store";
import { radarAccess } from "@/lib/billing/store";
import { firstDeployActivity } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { editorialAccess, editorialPath } from "@/lib/editorial/access";
import { requireSignedInMember } from "@/lib/members/dal";
import { memberResourceAvailability } from "@/lib/members/resource-availability";
import { personalCalendarEnabled, savedOpportunities } from "@/lib/opportunities/personal-calendar";
import styles from "./member-home.module.css";

export const metadata: Metadata = { title: "Sua comunidade | Apogee" };

export default async function MemberHomePage() {
  const member = await requireSignedInMember("/membros", { allowRadarSetup: true });
  // A buyer can return to the course before completing the Radar questionnaire.
  // Keep all other features behind their existing onboarding and access checks.
  if (member.radarProfileRequired && await needsRadarSetup(member)) {
    const setup = radarSetupPath("/membros");
    if (await courseAccess(member.id).catch(() => null) !== "granted") redirect(setup);
    return <MemberWorkspace member={member} current="home" showProfilePrompt={false}>
      <div className={styles.dashboard}>
        <MemberPageHero area="home" title="Minha comunidade"
          summary="Seu curso está disponível. Para usar o Radar, complete seu perfil.">
          <Link href={COURSE_PATH} prefetch={false} data-ap-button="primary">Meu curso · Sua equipe de funcionários IA</Link>
          <Link href={setup} data-ap-button="secondary">Completar perfil do Radar</Link>
        </MemberPageHero>
      </div>
    </MemberWorkspace>;
  }
  const livemode = process.env.STRIPE_MODE !== "test";
  const [radar, resources, learning, editorial, course] = await Promise.all([
    radarAccess(member.id, livemode).catch(() => null),
    memberResourceAvailability(member.id, member.role),
    firstDeployActivity("/membros").catch(() => null),
    editorialAccess(member).catch(() => null),
    courseAccess(member.id).catch(() => null),
  ]);

  const showCalendar = radar?.active && personalCalendarEnabled();
  const saved = showCalendar ? await savedOpportunities(member.id).catch(() => null) : null;
  const savedCount = saved?.filter(item => !item.removedAt).length;
  const annual = learning?.access;
  const activity = learning?.activity;
  const accessLabel = annual?.active ? "Assinatura anual ativa." : radar?.active ? "Radar completo ativo." :
    annual && radar ? "Conta gratuita. 10 consultas mensais no Radar e 10 em Benefícios." : null;

  return <MemberWorkspace member={member} current="home" showProfilePrompt={course !== "granted"}>
    <div className={styles.dashboard}>
      <MemberPageHero area="home" title="Minha comunidade"
        summary="Encontre sua próxima oportunidade, avance no seu projeto e aproveite os recursos da Apogee.">
        <Link href="/membros/oportunidades" data-ap-button="primary">Explorar o Radar <ArrowRight size={16} aria-hidden="true" /></Link>
        {course === "granted" && <Link href={COURSE_PATH} prefetch={false} data-ap-button="secondary">Meu curso · Sua equipe de funcionários IA</Link>}
        {editorial?.ready && (editorial.admin || editorial.roles.length > 0) ?
          <Link href={editorialPath} data-ap-button="secondary">Área editorial</Link> : null}
      </MemberPageHero>
      <div className={styles.dashboardRow}>
        {showCalendar && <section aria-labelledby="member-agenda-title">
          <h2 id="member-agenda-title">Minha agenda</h2>
          <div className={styles.side} data-ap-card="">
            <p>{savedCount === undefined ? "Consulte suas oportunidades no calendário." : savedCount === 0 ?
              "Nenhuma oportunidade salva." : savedCount === 1 ? "1 oportunidade salva." : `${savedCount} oportunidades salvas.`}</p>
            <Link href="/membros/meu-calendario" data-ap-button="secondary">Abrir calendário</Link>
          </div>
        </section>}
        <section aria-labelledby="member-next-title">
          <h2 id="member-next-title">Seu próximo passo</h2>
          <div className={styles.next} data-ap-card="">
            <div>
              <h3>{activity ? FIRST_DEPLOY_GUIDE.chapterTitle : resources.ferramentas ? "Escolha uma ferramenta" : "Explore o Radar"}</h3>
              <p>{activity ? activity.completed ? "Atividade concluída. Revise o guia quando quiser." :
                "Defina a primeira entrega e escolha como publicar seu projeto." :
                resources.ferramentas ? "Encontre projetos, skills e aplicativos para a tarefa que você quer resolver." :
                "Busque vagas, eventos e programas e confira os prazos de inscrição."}</p>
            </div>
            <Link href={activity ? `${implementationChapterHref(1)}#atividade-${activity.id}` : resources.ferramentas ? "/membros/ferramentas" : "/membros/oportunidades"} data-ap-button="secondary">
              {activity ? "Ver capítulo" : resources.ferramentas ? "Abrir ferramentas" : "Abrir o Radar"}
            </Link>
          </div>
        </section>
        {!showCalendar && <section aria-labelledby="member-access-title">
          <h2 id="member-access-title">Meu acesso</h2>
          <div className={styles.side} data-ap-card="">
            {accessLabel && <p>{accessLabel}</p>}
            <Link href="/membros/assinatura" data-ap-button="secondary">Ver meu acesso</Link>
          </div>
        </section>}
      </div>
      <section aria-labelledby="member-today-title">
        <h2 id="member-today-title">O que você pode fazer hoje</h2>
        <CommunityResourceCards resources={resources} destination="members" />
      </section>
      {showCalendar && <p className={styles.access}>{accessLabel} <Link href="/membros/assinatura">Ver meu acesso</Link></p>}
    </div>
  </MemberWorkspace>;
}
