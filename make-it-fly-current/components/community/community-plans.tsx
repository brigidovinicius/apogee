import Link from "next/link";
import { PlanFeatures } from "./plan-features";
import { communityBillingEnabled } from "@/lib/billing/community-config";
import { CommunityCheckoutButton } from "./community-checkout-button";
import { CommunityJoinButton } from "./community-funnel";
import type { PublishedResources } from "./community-deliverables";
import styles from "./community-editorial.module.css";

export function CommunityPlans({
  preview = false, signedIn = false, subscribed = false, verifyHref, next, resources,
}: {
  preview?: boolean;
  signedIn?: boolean;
  subscribed?: boolean;
  verifyHref?: string;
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
          <p className={styles.terms}>Sem cartão e sem cobrança automática.</p>
          <PlanFeatures label="O que inclui a conta gratuita">
            <li>Até 10 oportunidades no Radar por mês</li>
            <li>Consulta às condições de até 10 ofertas por mês</li>
            <li>Fórum após verificar a conta</li>
          </PlanFeatures>
          {!subscribed && !verifyHref && (
            <div className={styles.planAction} data-ap-size="large" data-ap-card-actions="">
              <CommunityJoinButton preview={preview} signedIn={signedIn} next={next} />
            </div>
          )}
        </article>
        <article id="plano-anual" className={`${styles.planCard} ${styles.annualPlan}`} aria-labelledby="community-plan-title">
          <h3 id="community-plan-title">Assinatura anual</h3>
          <p data-annual-stage="annual_price" className={styles.price}>
            R$ 1.438,80 <small>por ano</small>
          </p>
          <p className={styles.terms}>Cobrança única anual com renovação automática. Equivale a R$ 119,90 por mês.</p>
          <PlanFeatures label="O que inclui a assinatura">
            <li>Todos os recursos da conta gratuita</li>
            <li>Experiências no mundo real</li>
            <li>Trilhas de Aprendizagem e Implementação</li>
            <li>Radar ilimitado</li>
            {resources.ferramentas && <li>Caixa de Ferramentas ilimitada</li>}
            <li>Encontre benefícios com consultas ilimitadas e resgate-os conforme as condições de cada oferta</li>
          </PlanFeatures>
          <div className={styles.planAction} data-ap-size="large" data-ap-card-actions="">
            {verifyHref ? <>
              <p>Pagamento confirmado. Falta confirmar o e-mail da sua conta.</p>
              <Link data-ap-button="primary" href={verifyHref}>Confirmar meu e-mail</Link>
            </> : <>
              {!available && !preview && !subscribed && <p>A contratação anual está temporariamente indisponível.</p>}
              <CommunityCheckoutButton signedIn={signedIn} preview={preview} subscribed={subscribed} next={next} />
            </>}
          </div>
        </article>
      </div>
      {preview && <p className={styles.note}>Pagamento desativado na prévia.</p>}
    </>
  );
}
