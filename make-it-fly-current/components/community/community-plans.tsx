import { communityBillingEnabled } from "@/lib/billing/community-config";
import { CommunityCheckoutButton } from "./community-checkout-button";
import { CommunityJoinButton } from "./community-funnel";
import styles from "./community-editorial.module.css";

export function CommunityPlans({
  preview = false, signedIn = false, subscribed = false, next,
}: {
  preview?: boolean;
  signedIn?: boolean;
  subscribed?: boolean;
  next?: string;
}) {
  const available = !preview && communityBillingEnabled();

  return (
    <>
      <div className={styles.planCards}>
        <article id="plano-gratuito" className={styles.planCard} aria-labelledby="free-plan-title">
          <h3 id="free-plan-title">Conta gratuita</h3>
          <p className={styles.price}>Grátis</p>
          {!subscribed && (
            <div className={styles.planAction}>
              <CommunityJoinButton secondary preview={preview} signedIn={signedIn} next={next} />
            </div>
          )}
        </article>
        <article id="plano-anual" className={`${styles.planCard} ${styles.annualPlan}`} aria-labelledby="community-plan-title">
          <h3 id="community-plan-title">Assinatura anual</h3>
          <div data-annual-stage="annual_price" className={styles.planPricing}>
            <p className={styles.price}>R$ 119,90 <small>/mês</small></p>
            <p className={styles.annualTotal}>R$ 1.438,80 em uma única cobrança anual.</p>
          </div>
          <div className={styles.planAction}>
            {!available && !preview && !subscribed && <p>A contratação anual está temporariamente indisponível.</p>}
            <CommunityCheckoutButton signedIn={signedIn} preview={preview} subscribed={subscribed} next={next} />
          </div>
        </article>
      </div>
      {preview && <p className={styles.note}>Pagamento desativado na prévia.</p>}
      <p className={styles.note}>Consulte as regras de <a href="#duvidas">cotas, renovação e acessos anteriores</a>.</p>
    </>
  );
}
