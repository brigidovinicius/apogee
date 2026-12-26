import { actionLabels } from "@/lib/action-labels";
import Link from "next/link";
import { Search } from "lucide-react";
import { BENEFIT_AUDIENCES } from "@/lib/benefits/types";
import navigation from "@/components/members/resource-header.module.css";
import styles from "./benefits.module.css";

type BenefitFiltersProps = {
  action: string;
  label?: string;
  placeholder: string;
  query: string;
  category: string;
  audience: string;
  categories: ReadonlyArray<{ slug: string; name: string; count?: number }>;
  canClear: boolean;
};

export function BenefitFilters({ action, label = "Buscar oferta", placeholder, query, category, audience, categories, canClear }: BenefitFiltersProps) {
  const selected = Number(Boolean(category)) + Number(Boolean(audience));
  return <form key={JSON.stringify([query, category, audience])} action={action} method="get"
    className={`${navigation.filters} ${styles.catalogueFilters}`} role="search" aria-label="Buscar benefícios">
    <div className={styles.catalogueSearch}>
      <label>{label}<div className={navigation.searchInput}><Search size={18} aria-hidden="true" />
        <input id="benefit-search" type="search" name="q" defaultValue={query} placeholder={placeholder} maxLength={100} />
      </div></label>
      <button data-ap-button="primary" type="submit">Buscar</button>
    </div>
    <details className={styles.catalogueFilterDetails}>
      <summary data-ap-button="secondary">Categoria e público{selected ? ` (${selected})` : ""}</summary>
      <div>
        <label>Categoria<select name="categoria" defaultValue={category}>
          <option value="">Todas as categorias</option>
          {categories.map(option => <option key={option.slug} value={option.slug}>{option.name}{option.count !== undefined ? ` (${option.count})` : ""}</option>)}
        </select></label>
        <label>Público<select name="publico" defaultValue={audience}>
          <option value="">Todos os públicos</option>
          {Object.entries(BENEFIT_AUDIENCES).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
        </select></label>
        <button data-ap-button="secondary" type="submit">Aplicar filtros</button>
      </div>
    </details>
    {canClear && <Link data-ap-button="secondary" href={action}>{actionLabels.clearFilters}</Link>}
  </form>;
}
