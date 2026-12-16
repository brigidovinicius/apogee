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
              <h3>Acesso ao treinamento</h3>
              <p>Pagamento único pela Stripe, sem renovação automática.</p>
            </div>
            <div>
              <p className={styles.price} data-grok-price>{price}</p>
              <p>Pix ou cartão</p>
            </div>
            {children}
          </div>
          <ul className={styles.features} aria-label="O que está incluído">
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
        <p>Você receberá o link de acesso por e-mail. Use o e-mail da sua conta Apogee no pagamento ou crie uma conta gratuita com o mesmo e-mail após a compra.</p>
        <p>A assinatura do Grok é paga à parte.</p>
      </div>
    </section>
  );
}
