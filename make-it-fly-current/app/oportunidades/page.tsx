import { localStaticOfferPreview } from "@/lib/offer-preview";
import { RadarOfferIntro } from "@/components/community/radar-offer-intro";
import { calendarSaveState } from "@/lib/opportunities/personal-calendar";
import { calendarReturnPath } from "@/lib/opportunities/calendar-navigation";
import type { Metadata } from "next";
import { OpportunitiesBoard } from "@/components/opportunities/opportunities-board";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import styles from "@/components/opportunities/opportunities.module.css";
import { listPublicOpportunityPage } from "@/lib/opportunities/access";
import { memberRadarLoginHref, memberRadarPath, radarCatalogueDetailQuery } from "@/lib/opportunities/navigation";
import { RadarAmplitude } from "@/components/analytics/radar-amplitude";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/members/dal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Radar de oportunidades | Apogee",
  description:
    "Descubra empregos, eventos, hackathons, projetos, bolsas e intercâmbios com fontes oficiais.",
  alternates: { canonical: "/oportunidades" },
  openGraph: {
    title: "Radar de oportunidades | Apogee",
    description: "Empregos, eventos, hackathons, projetos, bolsas e intercâmbios com fontes oficiais.",
    url: "/oportunidades", siteName: "Apogee", locale: "pt_BR", type: "website",
  },
  twitter: {
    card: "summary", title: "Radar de oportunidades | Apogee",
    description: "Empregos, eventos, hackathons, projetos, bolsas e intercâmbios com fontes oficiais.",
  },
};

export default async function OpportunitiesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "development" && localStaticOfferPreview()) {
    const { OfferPreviewPage } = await import("@/components/community/offer-preview");
    return <OfferPreviewPage screen="radar" />;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const memberPath = memberRadarPath(params);
  if (getSessionCookie(await headers()) && await getCurrentMember()) redirect(memberPath);

  const catalogue = await listPublicOpportunityPage(params).catch(() => null);
  const returnTo=calendarReturnPath('/membros/oportunidades?'+params);
  const saveState=await calendarSaveState(catalogue?.opportunities.map(item=>item.id)??[],returnTo);

  return (
    <div className={styles.page} data-ap-layout="radar">
      <SiteHeader
        current="opportunities"
        adaptive
        tone="light"
        memberHref={memberRadarLoginHref(params)}
      />

      <main data-journey-page="P019" id="experiencia" className={styles.main} tabIndex={-1}>
        <section data-ap-radar-hero="" data-ap-art="radar" className={`${styles.hero} ${styles.catalogueHero}`} aria-labelledby="opportunities-title">
          <h1 id="opportunities-title">Radar de oportunidades</h1>
          <p className={styles.lead}>
            Encontre empregos, eventos, bolsas e programas com fontes oficiais.
          </p>
        </section>

        {catalogue ? <RadarAmplitude view="radar_list_viewed" /> : null}
        {catalogue ? <OpportunitiesBoard opportunities={catalogue.opportunities} catalogue={catalogue} calendarSave={{ state: saveState, returnTo }} showCalendarLink editorialFeed publicCatalogue /> : (
          <section data-ap-panel="" aria-labelledby="catalogue-error">
            <h2 id="catalogue-error" role="alert">Catálogo temporariamente indisponível</h2>
            <p>Tente novamente sem perder sua busca e os filtros.</p>
            <a data-ap-button="primary" href={"/oportunidades" + radarCatalogueDetailQuery(params)}>Tentar novamente</a>
          </section>
        )}
        <RadarOfferIntro next={memberPath} />
      </main>

      <SiteFooter />
    </div>
  );
}
