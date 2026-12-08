import { communityBillingEnabled } from "@/lib/billing/community-config";
import { MONTHLY_DETAIL_LIMIT } from "@/content/community-offer";
import { CommunityCheckoutButton } from "./community-checkout-button";
import { CommunityJoinButton } from "./community-funnel";
import styles from "./community-editorial.module.css";

import type { PublishedResources } from "./community-deliverables";

export function CommunityPlans({
  preview = false, signedIn = false, subscribed = false, next, resources,
}: {
  preview?: boolean;
  signedIn?: boolean;
  subscribed?: boolean;
  next?: string;
  resources: PublishedResources;
}) {
  const available = !preview && communityBillingEnabled();

  return (
    <>
      <div className={styles.planCards}>
        <article id="plano-gratuito" className={styles.planCard} aria-labelledby="free-plan-title">
          <h3 id="free-plan-title">Conta gratuita</h3>
          <p className={styles.price}>Grátis</p>
          <p className={styles.planTerms}>Sem cartão. Até {MONTHLY_DETAIL_LIMIT} consultas por mês no Radar e {MONTHLY_DETAIL_LIMIT} em Benefícios.</p>
          {!subscribed && (
            <div className={styles.planAction}>
              <CommunityJoinButton secondary preview={preview} signedIn={signedIn} next={next} />
            </div>
          )}
        </article>
        <article id="plano-anual" className={`${styles.planCard} ${styles.annualPlan}`} aria-labelledby="community-plan-title">
          <h3 id="community-plan-title">Assinatura anual</h3>
          <p data-annual-stage="annual_price" className={styles.price}>R$ 1.438,80 <small>por ano</small></p>
          <p className={styles.planTerms}>Pagamento integral anual. Renovação automática. Equivale a R$ 119,90 por mês.</p>
          <div className={styles.planAction}>
            {!available && !preview && !subscribed && <p>A contratação anual está temporariamente indisponível.</p>}
            <CommunityCheckoutButton signedIn={signedIn} preview={preview} subscribed={subscribed} next={next} />
          </div>
          {!subscribed && available && <p className={styles.planPaymentNote}>Pagamento seguro com a Stripe.</p>}
          {preview && <p className={styles.planPaymentNote}>Pagamento desativado na prévia.</p>}
        </article>
      </div>
      <table className={styles.comparison} aria-label="Comparação entre conta gratuita e assinatura anual">
        <thead>
          <tr><th scope="col">Recurso</th><th scope="col">Conta gratuita</th><th scope="col">Assinatura anual</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Radar</th><td>{MONTHLY_DETAIL_LIMIT} consultas por mês</td><td>Radar completo</td></tr>
          <tr><th scope="row">Benefícios</th><td>{MONTHLY_DETAIL_LIMIT} consultas por mês</td><td>Resgate conforme as condições e a elegibilidade de cada oferta</td></tr>
          {resources.ferramentas && (
            <tr><th scope="row">Caixa de Ferramentas</th><td>Disponível na assinatura</td><td>Curadoria completa por tarefa</td></tr>
          )}
          <tr><th scope="row">Trilha de Aprendizagem</th><td>Incluída</td><td>Incluída</td></tr>
          <tr><th scope="row">Fórum</th><td>Com conta verificada</td><td>Com conta verificada</td></tr>
        </tbody>
      </table>
      <p className={styles.note}>Consulte as regras de <a href="#duvidas">cotas, renovação e acessos anteriores</a>.</p>
    </>
  );
}
