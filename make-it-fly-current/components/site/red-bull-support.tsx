import Image from "next/image";
import { ABERTURA } from "@/content/site";
import styles from "./red-bull-support.module.css";

export function RedBullSupport({ cinematic = false }: { cinematic?: boolean }) {
  return (
    <aside id="apoios" className={cinematic ? styles.sequence : styles.support}
      data-home-scene={cinematic ? "apoios" : undefined} aria-labelledby="apoios-titulo">
      <div className={cinematic ? styles.stage : styles.row} data-energy-stage={cinematic || undefined}>
        <p id="apoios-titulo" className={cinematic ? styles.statement : styles.heading}>
          <span>Energizados</span>{" "}
          <em>por:</em>
        </p>
        <div className={cinematic ? styles.art : styles.partners}>
          <Image className={styles.can} src={ABERTURA.apoio.logo} alt="Red Bull" width={1726} height={4918}
            sizes={cinematic ? "(max-width: 767px) 22vw, 11vw" : "(max-width: 640px) 24px, 27px"} />
          {!cinematic && <Image src="/partners/impact-hub-floripa.webp" alt="Impact Hub Floripa"
            width={936} height={434} sizes="90px" />}
        </div>
      </div>
    </aside>
  );
}
