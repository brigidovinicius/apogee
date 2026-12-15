"use client";

import { interfaceText } from "@/lib/presentation-text.mjs";
import Link from "next/link";
import type { StudentOpportunity } from "@/lib/opportunities/types";
import { homeRadarCategories, useHomeRadar } from "./use-home-radar";
import styles from "./editorial-home.module.css";
import { opportunityDetailPath } from "@/lib/opportunities/detail-path";
import { OpportunityDates } from "@/components/opportunities/opportunity-dates";

export function HomeRadarList({ opportunities, capturedAt }: { opportunities: StudentOpportunity[]; capturedAt: string }) {
  const { category, setCategory, visible: items, refreshTime } = useHomeRadar(opportunities, capturedAt, 4);

  return <div>
    <nav className={styles.radarCategories} aria-label="Prévia por categoria">
      {homeRadarCategories.map((item) => <Link prefetch={false} key={item.id} href={item.href} aria-current={category === item.id ? "true" : undefined}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          setCategory(item.id);
          refreshTime();
        }}>{item.label}</Link>)}
    </nav>
    <div aria-live="polite" aria-atomic="true">
      {items.length ? <ul className={styles.opportunities}>
        {items.map((item) => <li key={item.id}>
          <Link prefetch={false} href={opportunityDetailPath(item.id)} className={styles.opportunity}>
            <div>
              <p className={styles.opportunityOrganization}>{interfaceText(item.organization)} · {item.kind}</p>
              <h3 data-ap-heading="" data-ap-art="radar">{interfaceText(item.title)}</h3>
              <OpportunityDates opportunity={item} />
            </div>
            <p className={styles.opportunityBenefit}>{interfaceText(item.benefit)}</p>
            <span className={styles.srOnly}>Ver detalhes da oportunidade</span>
          </Link>
        </li>)}
      </ul> : <p className={styles.catalogueMessage}>Nenhuma oportunidade disponível nesta prévia agora. Explore as outras categorias no Radar</p>}
    </div>
    <p className={styles.catalogueNote}>Consulte até 10 oportunidades por mês gratuitamente. Conheça a comunidade para acessar o Radar completo.</p>
  </div>;
}
