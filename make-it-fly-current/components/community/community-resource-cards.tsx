import { educationTracks } from "@/lib/deliverables/education-tracks";
import Link from "next/link";
import type { PublishedResources } from "./community-deliverables";
import { EVENTS_PATH } from "@/lib/eventos/catalogo";
import styles from "./community-offer.module.css";

export function CommunityResourceCards({ resources, destination }: {
  resources?: PublishedResources;
  destination: "home" | "members" | "preview";
}) {
  const directory = destination === "members";
  const toolboxPreview = directory && !resources?.ferramentas;
  const cards = [
    {
      artwork: "radar",
      name: "Radar",
      text: directory ? "Encontre eventos e oportunidades de acordo com seus interesses." : "Oportunidades, requisitos e prazos.",
      href: directory ? "/membros/oportunidades" : "/oportunidades",
      action: destination === "home" ? "Explorar o Radar" : "Abrir o Radar",
    },
    {
      artwork: "perks",
      name: "Benefícios",
      text: "Ofertas vigentes e condições dos parceiros.",
      href: directory ? "/membros/beneficios" : "/beneficios",
      action: "Ver benefícios",
    },
    ...(directory || resources?.ferramentas ? [{
      artwork: "ferramentas",
      name: "Caixa de Ferramentas",
      href: destination === "home" ? "/comunidade#ferramentas" : "/membros/ferramentas",
      ...(toolboxPreview ? {
        text: "Projetos, skills e aplicativos de IA incluídos na assinatura anual.",
        action: "Conhecer a Caixa",
      } : {
        text: directory ? "Uma curadoria de conteúdo para dar superpoderes à sua IA." : "Ferramentas por categoria, com links oficiais.",
        action: destination === "home" ? "Conhecer ferramentas" : "Abrir ferramentas",
      }),
    }] : []),
    ...(directory ? Object.values(educationTracks) : []),
    ...(destination !== "home" ? [{
      artwork: "eventos",
      name: "Eventos",
      text: "Próximos encontros, fotos e vídeos.",
      href: EVENTS_PATH,
      action: "Abrir eventos",
    }] : []),
  ];

  const memberOrder = ["ferramentas", "perks", "eventos", "radar", "implementacao", "trilha"];
  const displayedCards = directory ? cards.toSorted((first, second) =>
    memberOrder.indexOf(first.artwork) - memberOrder.indexOf(second.artwork)) : cards;
  return <ul className={directory ? styles.memberResources : styles.pillarGrid} aria-label={directory ? "Recursos da comunidade" : undefined}>
    {displayedCards.map(card => (
      <li data-ap-card={directory ? undefined : "resource"} data-ap-icon={card.artwork} className={styles.pillar} key={card.artwork}>
        <h3>{card.name}</h3>
        <p>{card.text}</p>
        <Link data-ap-button="secondary" prefetch={false} href={card.href}>{card.action}</Link>
      </li>
    ))}
  </ul>;
}
