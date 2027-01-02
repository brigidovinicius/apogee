import type { ReactNode } from "react";
import Image from "next/image";
import { Check, LockKeyhole } from "lucide-react";
import styles from "./pricing-7.module.css";

type PricingProps = {
  label: string;
  title: ReactNode;
  features: string[];
  price: string;
  memberAccess: ReactNode;
  children: ReactNode;
};

// The three agents use the same colors as the illustrations in the course outline.
function TeamMark() {
  return (
    <svg viewBox="0 0 98 46" width="98" height="46" aria-hidden="true" focusable="false">
      {[
        { x: 20, y: 25, angle: -12, light: "#adfff1", dark: "#009789" },
        { x: 78, y: 25, angle: 12, light: "#ffd8f2", dark: "#ed467d" },
        { x: 49, y: 20, angle: 0, light: "#ebdfff", dark: "#8354ed" },
      ].map(({ x, y, angle, light, dark }) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${angle})`}>
          <defs>
            <radialGradient id={`offer-agent-${x}`} cx=".35" cy=".15" r=".85">
              <stop stopColor={light} /><stop offset="1" stopColor={dark} />
            </radialGradient>
          </defs>
          <circle r="19" fill={`url(#offer-agent-${x})`} stroke="var(--ap-navy)" strokeWidth="2" />
          <rect x="-13" y="-7" width="26" height="15" rx="7.5" fill="var(--ap-navy)" />
          <path d="M-5-1v3m10-3v3" stroke="white" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

export default function Pricing({ label, title, features, price, memberAccess, children }: PricingProps) {
  return (
    <section id="oferta" aria-labelledby="offer-title" className={styles.offer}>
      <div className={styles.card}>
        <header className={styles.heading}>
          <p><TeamMark />{label}</p>
          <h2 id="offer-title">{title}</h2>
        </header>
        <div className={styles.plan}>
          <p className={styles.price} data-grok-price>{price}</p>
          {children}
          <p className={styles.secure}>
            <LockKeyhole size={16} aria-hidden="true" />
            Pagamento seguro via{" "}
            <Image src="/brand/benefits/stripe.png" alt="Stripe" width={200} height={67} unoptimized />
          </p>
          <p className={styles.delivery}>Após a confirmação, você recebe o link por e-mail. Entre ou crie sua conta gratuita na Apogee com o mesmo e-mail da compra.</p>
          <div className={styles.member}>{memberAccess}</div>
        </div>
        <div className={styles.contents}>
          <h3>Seu primeiro agente em 9 passos</h3>
          <ul aria-label="O que você recebe">
            {features.map(feature => (
              <li key={feature}>
                <Check size={18} strokeWidth={2.6} aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
