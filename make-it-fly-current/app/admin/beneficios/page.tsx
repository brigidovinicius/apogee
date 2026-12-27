import { resultWindow } from "@/lib/navigation/result-window";
import { ResultFocus } from "@/components/site/result-focus";
import { MoreResults } from "@/components/site/more-results";
import navigation from "@/components/members/resource-header.module.css";
import Link from "next/link";
import { VOUCHER_ADMIN_PATH } from "@/lib/workshop-voucher/input";
import { adminDeliverables } from "@/lib/deliverables/store";
import { DeliverableEditor } from "@/components/community/deliverable-editor";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import styles from "@/components/community/deliverables.module.css";
import { adminBenefitWorkspace } from "@/lib/benefits/store";
import { REDEMPTION_LABELS } from "@/lib/benefits/types";
import { BenefitCategoryForm, BenefitRedemptionReview } from "@/components/benefits/admin-forms";
export const dynamic = "force-dynamic";
export const metadata = { title: "Benefícios" };
const date = (v: Date | null) => v ? v.toISOString().slice(0, 10) : "";
const labels: Record<string, string> = { draft: "Rascunho", published: "Publicada", archived: "Arquivada" };
type Filters = { q?: string; situacao?: string; lote?: string };
export default async function BenefitsAdmin({ searchParams }: { searchParams: Promise<Filters> }) {
  const { benefits } = await adminDeliverables("/admin/beneficios");
  const { categories, organization, redemptions, monitor } = await adminBenefitWorkspace();
  const { q, situacao, lote } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const statuses = [...new Set(benefits.map(b => b.status))].sort();
  const status = situacao && statuses.includes(situacao) ? situacao : "";
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const terms = normalize(search).split(/\s+/);
  const matches = benefits.filter(b => (!status || b.status === status) &&
    terms.every(term => normalize(b.name + " " + b.partner).includes(term)));
  const { rows, batch, firstNew } = resultWindow(matches, lote);
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (status) params.set("situacao", status);
  const list = "/admin/beneficios" + (params.size ? "?" + params : "");
  const available = monitor.filter(check => check.available).length;
  const checks = new Map(monitor.map(check => [check.benefit_id, check]));
  const choices = categories.map(c => ({ id: c.id, name: `${c.name} · ${labels[c.status] ?? c.status}` }));
  return <div className={styles.admin}><AdminPageHeader title="Benefícios" description="Cadastre apenas acordos comprovados. Rascunhos e benefícios fora da vigência não aparecem para o assinante." />
    <p><Link data-ap-button="secondary" href={VOUCHER_ADMIN_PATH}>Gerenciar vouchers do workshop OpenAI</Link></p>
    <h2 data-ap-heading="">Ofertas</h2>
    <p>{available} ofertas disponíveis de {monitor.length} aprovadas. {available < 100 ? "O catálogo está abaixo da meta de 100 ofertas vigentes." : "Meta de 100 ofertas atingida."}</p><details><summary data-ap-disclosure="">Novo benefício</summary><DeliverableEditor kind="benefit" choices={choices} /></details>
    <form className={navigation.filters} role="search" aria-label="Filtrar ofertas" key={list}>
      <label>Oferta ou parceiro<input type="search" name="q" defaultValue={search} maxLength={100} /></label>
      <label>Situação<select name="situacao" defaultValue={status}>
        <option value="">Todas</option>
        {statuses.map(value => <option key={value} value={value}>{labels[value] ?? value}</option>)}
      </select></label>
      <button data-ap-button="primary" type="submit">Buscar</button>
      {(search || status) && <Link href="/admin/beneficios" data-ap-button="secondary">Limpar filtros</Link>}
    </form>
    <ResultFocus key={list + ":" + batch} />
    <p role="status">{matches.length} de {benefits.length} ofertas</p>
    {!benefits.length ? <p>Nenhum benefício cadastrado.</p> : !matches.length ? <p>Nenhuma oferta encontrada. Ajuste os filtros.</p> : rows.map(b => { const o = organization.find(row => row.benefit_id === b.id); return <details id={"edicao-" + b.id} tabIndex={-1} key={b.id}><summary data-ap-disclosure="">{b.name} · {labels[b.status] ?? b.status}</summary>{b.status === "published" ? <p>{checks.get(b.id)?.available ? "Disponível" : "Indisponível"} · {checks.get(b.id)?.reason ?? "Sem checagem vigente"}{checks.get(b.id)?.checked_at ? ` · ${new Date(checks.get(b.id)!.checked_at!).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}</p> : null}<DeliverableEditor kind="benefit" choices={choices} values={{ id: b.id, revision: b.revision ?? "", name: b.name, partner: b.partner, audience: b.audience ?? "geral", description: b.description, evidenceUrl: b.evidence_url ?? "", eligibility: b.eligibility, availability: b.availability, startsAt: date(b.starts_at), endsAt: date(b.ends_at), verifiedOn: date(b.verified_at), redemption: b.redemption, redemptionUrl: b.redemption_url, status: b.status, sortOrder: String(b.sort_order), categoryId: o?.category_id ?? "", providerLabel: o?.provider_label ?? "", providerAccess: o?.provider_access ?? "unconfirmed", sourceUrl: o?.source_url ?? "" }} /></details>; })}
    <MoreResults list={list} batch={batch} target={firstNew && "edicao-" + firstNew.id} shown={rows.length} total={matches.length} label="ofertas" />
    <h2 data-ap-heading="">Categorias</h2><details><summary data-ap-disclosure="">Nova categoria</summary><BenefitCategoryForm /></details>{categories.map(c => <details key={c.id}><summary data-ap-disclosure="">{c.name} · {labels[c.status] ?? c.status}</summary><BenefitCategoryForm category={c} /></details>)}
    <h2 data-ap-heading="">Conferência de resgates</h2><p>Últimos 100 pedidos. Confirme o resultado com evidência do parceiro.</p>
    {!redemptions.length ? <p>Nenhum resgate iniciado.</p> : redemptions.map(r => <details key={r.id}><summary data-ap-disclosure="">{r.benefit_name} · {REDEMPTION_LABELS[r.status]}</summary><p>Conta: {r.user_id} · Iniciado em {r.started_at.toLocaleDateString("pt-BR", { timeZone: "UTC" })}</p><BenefitRedemptionReview redemption={r} /></details>)}
  </div>;
}
