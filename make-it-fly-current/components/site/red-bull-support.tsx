import Image from "next/image";
import styles from "./red-bull-support.module.css";

const partners = [
  { name: "Red Bull", src: "/partners/red-bull-can-white.png", width: 1726, height: 4918, size: "(max-width: 640px) 24px, 27px", className: styles.can },
  { name: "Impact Hub Floripa", src: "/partners/impact-hub-floripa.webp", width: 936, height: 434, size: "90px" },
];

export function RedBullSupport() {
  return (
    <aside id="apoios" className={styles.support} aria-labelledby="apoios-titulo">
      <p id="apoios-titulo" className={styles.heading}>Energizados <em>por:</em></p>
      <div className={styles.partners}>
        {partners.map(partner => (
          <Image key={partner.name} className={partner.className} src={partner.src} alt={partner.name} width={partner.width} height={partner.height} sizes={partner.size} />
        ))}
      </div>
    </aside>
  );
}
