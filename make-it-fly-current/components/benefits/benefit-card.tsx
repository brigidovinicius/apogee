import { ArrowRight, CalendarDays } from "lucide-react";
import Link from "next/link";
import { PartnerMark } from "./partner-mark";
import { BENEFIT_AUDIENCES, PROVIDER_ACCESS_LABELS, type CatalogueBenefit } from "@/lib/benefits/types";
import { BenefitSaveButton } from "./member-forms";
import styles from "./benefits.module.css";

export function BenefitCard({ benefit, validity, detailSearch = "" }: { benefit: CatalogueBenefit; validity: string; detailSearch?: string }) {
  const href = `/membros/beneficios/${encodeURIComponent(benefit.id)}${detailSearch}`;

  return (
    <article id={`oferta-${benefit.id}`} tabIndex={-1} data-ap-card="" className={`${styles.card} ${styles.offerCard}`}>
      <div className={styles.offerTop}>
        <div className={styles.brand}>
          <div className={styles.brandMeta}>
            <p>{benefit.partner}</p>
            <span className={styles.category}>{benefit.category_name ?? "Geral"} · {BENEFIT_AUDIENCES[benefit.audience]}</span>
          </div>
        </div>
        <BenefitSaveButton benefitId={benefit.id} name={benefit.name} saved={benefit.saved} />
      </div>

      <div className={styles.offerBody}>
        <h3><PartnerMark partner={benefit.partner} offerId={benefit.id} />{benefit.name}</h3>
        {benefit.description !== benefit.name && <p className={styles.description}>{benefit.description}</p>}
        {benefit.eligibility && <p className={styles.condition}><strong>Quem pode resgatar</strong>{benefit.eligibility}</p>}
        {benefit.provider_access !== "unconfirmed" && <p className={styles.access}>{PROVIDER_ACCESS_LABELS[benefit.provider_access]}</p>}
      </div>

      <div className={styles.offerFooter} data-ap-card-actions="">
        <div>
          <span className={styles.validity}>{validity && <CalendarDays size={16} aria-hidden="true" />}{validity}</span>
          {benefit.provider_label && <span className={styles.provider}>{benefit.provider_label}</span>}
        </div>
        <Link href={href} className={styles.offerLink} data-ap-button="secondary" aria-label={`Ver condições da oferta: ${benefit.name}`}>
          Ver condições <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
