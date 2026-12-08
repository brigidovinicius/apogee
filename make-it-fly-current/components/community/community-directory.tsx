import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { availableDeliverables, type PublishedResources } from "./community-deliverables";
import styles from "./community-editorial.module.css";

export function CommunityDirectory({
  resources, signedIn, subscribed, hasBenefits,
}: {
  resources: PublishedResources;
  signedIn: boolean;
  subscribed: boolean;
  hasBenefits?: boolean | null;
}) {
  return (
    <div className={styles.directory}>
      {availableDeliverables(resources).map(entry => {
        const accessLink = entry.id === "ferramentas" && subscribed ? { href: "/membros/ferramentas", action: "Abrir a Caixa" }
          : entry.id === "trilha" && signedIn ? { href: "/membros/trilha", action: "Abrir a Trilha" }
          : entry;

        return (
          <article id={entry.id} key={entry.id} className={styles.resource}>
            {(entry.id !== "perks" || hasBenefits !== false) && (
              <figure className={styles.resourceImage}>
                <Image src={entry.image} alt={entry.imageAlt} width={600} height={400}
                  sizes="(max-width: 600px) 92vw, (max-width: 1240px) 45vw, 568px" unoptimized />
                {entry.id === "perks" && <figcaption>Exemplo de oferta do catálogo</figcaption>}
              </figure>
            )}
            <div className={styles.resourceCopy}>
              <h3>{entry.label}</h3>
              <p>{entry.description}</p>
              {entry.id === "perks" && hasBenefits === false && <p className={styles.note}>Sem ofertas vigentes no momento.</p>}
              <div data-ap-card-actions="">
                <Link href={accessLink.href} prefetch={false}>
                  {accessLink.action} <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
