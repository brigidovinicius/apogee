import { resultWindow } from "@/lib/navigation/result-window";
import { ResultFocus } from "@/components/site/result-focus";
import { MoreResults } from "@/components/site/more-results";
import { actionLabels } from "@/lib/action-labels";
import { communityPlansPath } from "@/lib/billing/community-navigation";
import { MemberPageHero } from "@/components/members/member-page-hero";
import { PartnerMark } from "@/components/benefits/partner-mark";
import { WorkshopVoucherCard } from "@/components/workshop-voucher/card";
import Link from "next/link";
import { previewBenefitCatalogue } from "@/lib/benefits/preview";
import { benefitNavigation, type BenefitSearchParams } from "@/lib/benefits/navigation";
import { BENEFIT_AUDIENCES, BENEFIT_PATHS } from "@/lib/benefits/types";
import { MonthlyQuota } from "@/components/community/radar-quota";
import { monthlyDetailState } from "@/lib/members/monthly-detail";
import { BenefitFilters } from "./benefit-filters";
import shared from "@/components/members/members.module.css";
import styles from "./benefits.module.css";

export async function BenefitPreviewCatalogue({ params, userId }: { params: BenefitSearchParams; userId?: string }) {
  const { query, category, audience, detailSearch, listHref } = benefitNavigation(params, "catalogue");
  const base = userId ? BENEFIT_PATHS.catalogue : "/beneficios";
  const [catalogue, quota] = await Promise.all([
    previewBenefitCatalogue({ query, category, audience }).catch(() => null),
    userId ? monthlyDetailState(userId, "beneficios") : null,
  ]);

  const { rows, batch, firstNew } = resultWindow(catalogue?.offers ?? [], params.lote);
  const list = userId ? listHref : listHref.replace(BENEFIT_PATHS.catalogue, base);
  return <div data-ap-benefits="preview" className={`${shared.container} ${styles.root}`} data-public-catalogue={!userId || undefined}>
    {userId ? <MemberPageHero area="beneficios" title="Benefícios" summary="Encontre descontos e créditos de parceiros e confira as condições de cada oferta." /> :
      <header className={styles.header}><h1>Benefícios</h1><p>Consulte as condições de até 10 ofertas por mês com a conta gratuita.</p></header>}
    {userId && <WorkshopVoucherCard />}
    {quota ? <MonthlyQuota quota={quota} area="Benefícios" next={listHref} /> : <p className={styles.createAccount}><Link data-ap-button={catalogue ? "secondary" : "primary"} href={communityPlansPath(listHref)} prefetch={false}>{actionLabels.plans}</Link></p>}
    {catalogue ? <section aria-labelledby="preview-benefit-heading">
      <ResultFocus key={list} />
      <h2 data-ap-heading="" id="preview-benefit-heading" className={styles.offerHeading}>Ofertas da Apogee</h2>
      <BenefitFilters action={base} placeholder="Ex.: IA" query={query} category={category} audience={audience}
        categories={catalogue.categories} canClear={Boolean(query || category || audience)} />
      <p className={styles.result} role="status">Ofertas encontradas ({catalogue.offers.length}).</p>
      {catalogue.offers.length > 0 ? <div className={styles.cards}>{rows.map(offer => <article key={offer.id} id={`oferta-${offer.id}`} tabIndex={-1} data-ap-card="" className={styles.card}>
        <div className={styles.cardTop}><span className={styles.category}>{offer.category ?? "Geral"}</span></div>
        <p className={styles.partner}>{offer.partner}</p><h3 data-ap-heading="" className={styles.previewTitle}><PartnerMark partner={offer.partner} offerId={offer.id} />{offer.name}</h3><p>{BENEFIT_AUDIENCES[offer.audience]}</p>
        <Link data-ap-button="secondary" href={`${BENEFIT_PATHS.catalogue}/${encodeURIComponent(offer.id)}${detailSearch}`} prefetch={false} className={styles.textLink}
          aria-label={`${userId ? "Ver" : "Entrar para ver"} condições da oferta: ${offer.name}`}>{userId ? "Ver condições" : "Entrar para ver condições"}</Link>
      </article>)}</div> : <p className={styles.empty}>{query || category || audience ? "Nenhuma oferta com esses filtros." : "Sem ofertas vigentes no momento."}</p>}
      <MoreResults list={list} batch={batch} target={firstNew && `oferta-${firstNew.id}`} shown={rows.length} total={catalogue.offers.length} label="ofertas" />
    </section> : <section className={styles.empty}>
      <h2 role="alert">O catálogo está temporariamente indisponível</h2>
      <p>Enquanto isso, você pode conferir como o acesso a Benefícios funciona.</p>
      <Link data-ap-button="secondary" href="/comunidade#perks">Ver condições de acesso</Link>
    </section>}
  </div>;
}
