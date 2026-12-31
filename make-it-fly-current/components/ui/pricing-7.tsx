import type { ReactNode } from "react";
import { CheckIcon } from "lucide-react";
import styles from "./pricing-7.module.css";

type PricingProps = {
  label: string;
  title: ReactNode;
  features: string[];
  price: string;
  children: ReactNode;
};

export default function Pricing({ label, title, features, price, children }: PricingProps) {
  return (
    <section id="oferta" aria-labelledby="offer-title" className={styles.offer}>
      <header className={styles.heading}>
        <span>{label}</span>
        <h2 id="offer-title">{title}</h2>
      </header>
      <div className={styles.frame}>
        <div className={styles.card}>
          <div className={styles.plan}>
            <div>
              <h3>Seu primeiro agente em 9 passos</h3>
              <p>Escolha um dos 27 roteiros, defina suas regras e teste o resultado antes de usar na sua rotina.</p>
            </div>
            <div>
              <p className={styles.price} data-grok-price>{price}</p>
              <p><strong>Pagamento único</strong> por Pix ou cartão, sem renovação automática.</p>
              <p className="grok-plan-note">Pratique sem assinar o Grok. Para usar os agentes no Grok Bot, você precisa de um plano compatível, pago à parte.</p>
            </div>
            {children}
          </div>
          <ul className={styles.features} aria-label="O que está incluído">
            <li className="grok-includes">O que você recebe</li>
            {features.map(feature => (
              <li key={feature}>
                <span aria-hidden="true"><CheckIcon size={13} strokeWidth={3} /></span>
                {feature}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className={styles.note}>
        <p>Após a confirmação do pagamento pela Stripe, você recebe o link por e-mail. Entre na Apogee ou crie uma conta gratuita com o mesmo e-mail da compra.</p>
      </div>
    </section>
  );
}
