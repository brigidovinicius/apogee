import { implementationChapterHref, teamChapterTitle } from "@/lib/deliverables/education-tracks";
import Link from "next/link";
import { redirect } from "next/navigation";
import { needsRadarSetup, radarSetupPath } from "@/lib/members/radar-onboarding";
import type { Metadata } from "next";
import { ArrowRight, CalendarDays, BookOpen, KeyRound, Wrench } from "lucide-react";
import { MemberPageHero } from "@/components/members/member-page-hero";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { CommunityResourceCards } from "@/components/community/community-resource-cards";
import { courseAccess, COURSE_PATH } from "@/lib/billing/course-store";
import { radarAccess } from "@/lib/billing/store";
import { deliverableMember } from "@/lib/deliverables/store";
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
          <Link href={COURSE_PATH} prefetch={false} data-ap-button="primary">Abrir meu curso <ArrowRight aria-hidden="true" /></Link>
          <Link href={setup} data-ap-button="secondary">Completar perfil do Radar</Link>
        </MemberPageHero>
      </div>
    </MemberWorkspace>;
  }
  const livemode = process.env.STRIPE_MODE !== "test";
  const [radar, resources, learning, editorial, course] = await Promise.all([
    radarAccess(member.id, livemode).catch(() => null),
    memberResourceAvailability(member.id, member.role),
    deliverableMember("/membros").catch(() => null),
    editorialAccess(member).catch(() => null),
    courseAccess(member.id).catch(() => null),
  ]);

  const showCalendar = radar?.active && personalCalendarEnabled();
  const saved = showCalendar ? await savedOpportunities(member.id).catch(() => null) : null;
  const savedCount = saved?.filter(item => !item.removedAt).length;
  const annual = learning?.access;
  const showTeam = annual?.allowed || course === "granted";
  const verifyEmail = annual?.requiresEmailVerification;
  const accessLabel = verifyEmail ? "Pagamento confirmado. Confirme seu e-mail para liberar o plano anual." :
    annual?.active ? "Assinatura anual ativa." : radar?.active ? "Radar completo ativo." :
    annual && radar ? "Conta gratuita. 10 consultas mensais no Radar e 10 em Benefícios." : null;

  return <MemberWorkspace member={member} current="home" showProfilePrompt={course !== "granted"}>
    <div className={styles.dashboard}>
      <MemberPageHero area="home" title="Minha comunidade"
        summary="Encontre sua próxima oportunidade, avance no seu projeto e aproveite os recursos da Apogee.">
        {course === "granted" && <Link href={COURSE_PATH} prefetch={false} data-ap-button={verifyEmail ? "secondary" : "primary"}>Abrir meu curso <ArrowRight aria-hidden="true" /></Link>}
        {verifyEmail && <Link href="/membros/assinatura" data-ap-button="primary">Confirmar meu e-mail</Link>}
        <Link href="/membros/oportunidades" data-ap-button={verifyEmail || course === "granted" ? "secondary" : "primary"}>Abrir o Radar <ArrowRight size={16} aria-hidden="true" /></Link>
        {editorial?.ready && (editorial.admin || editorial.roles.length > 0) ?
          <Link href={editorialPath} data-ap-button="secondary">Abrir área editorial</Link> : null}
      </MemberPageHero>
      <div id="resumo" className={styles.dashboardRow}>
        {showCalendar && <section aria-labelledby="member-agenda-title">
          <div className={styles.rowTitle}><CalendarDays size={21} aria-hidden="true" /><h2 id="member-agenda-title">Minha agenda</h2></div>
          <div className={styles.side}>
            <p>{savedCount === undefined ? "Consulte suas oportunidades no calendário." : savedCount === 0 ?
              "Nenhuma oportunidade salva." : savedCount === 1 ? "1 oportunidade salva." : `${savedCount} oportunidades salvas.`}</p>
            <Link href="/membros/meu-calendario" data-ap-button="secondary">Abrir calendário</Link>
          </div>
        </section>}
        {(showTeam || resources.ferramentas) && <section aria-labelledby="member-next-title">
          <div className={styles.rowTitle}>{showTeam ? <BookOpen size={21} aria-hidden="true" /> : <Wrench size={21} aria-hidden="true" />}<h2 id="member-next-title">Seu próximo passo</h2></div>
          <div className={styles.next}>
            <div>
              <h3>{showTeam ? teamChapterTitle : "Escolha uma ferramenta"}</h3>
              <p>{showTeam ? "Abra o capítulo 2 para começar ou retomar o último módulo estudado." :
                "Encontre projetos, skills e aplicativos para a tarefa que você quer resolver."}</p>
            </div>
            <Link href={showTeam ? implementationChapterHref(2) : "/membros/ferramentas"} data-ap-button="primary">
              {showTeam ? "Continuar no capítulo 2" : "Abrir ferramentas"} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>}
        {!showCalendar && <section aria-labelledby="member-access-title">
          <div className={styles.rowTitle}><KeyRound size={21} aria-hidden="true" /><h2 id="member-access-title">Meu acesso</h2></div>
          <div className={styles.side}>
            {course === "granted" && <p>Curso avulso · Equipe IA</p>}
            {accessLabel && <p>{accessLabel}</p>}
            <Link href="/membros/assinatura" data-ap-button="secondary">Ver meu acesso</Link>
          </div>
        </section>}
      </div>
      <section aria-labelledby="member-today-title">
        <h2 id="member-today-title">O que você pode fazer hoje</h2>
        <CommunityResourceCards resources={resources} destination="members" />
      </section>
      {showCalendar && <p className={styles.access}>{accessLabel} <Link data-ap-button="secondary" href="/membros/assinatura">Ver meu acesso</Link></p>}
    </div>
  </MemberWorkspace>;
}
