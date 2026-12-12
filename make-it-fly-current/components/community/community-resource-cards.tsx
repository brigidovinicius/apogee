import Link from "next/link";
import type { PublishedResources } from "./community-deliverables";
import { EVENTS_PATH } from "@/lib/eventos/catalogo";
import styles from "./community-offer.module.css";

export function CommunityResourceCards({ resources, destination }: {
  resources?: PublishedResources;
  destination: "home" | "members" | "preview";
}) {
  const cards = [
    {
      artwork: "radar",
      name: "Radar",
      text: destination === "members" ? "Encontre eventos e oportunidades de acordo com seus interesses." : "Oportunidades, requisitos e prazos.",
      href: destination === "members" ? "/membros/oportunidades" : "/oportunidades",
      action: destination === "home" ? "Explorar o Radar" : "Abrir o Radar",
    },
    {
      artwork: "perks",
      name: "Benefícios",
      text: "Ofertas vigentes e condições dos parceiros.",
      href: destination === "members" ? "/membros/beneficios" : "/beneficios",
      action: "Ver benefícios",
    },
    ...(resources?.ferramentas ? [{
      artwork: "ferramentas",
      name: "Caixa de Ferramentas",
      text: destination === "members" ? "Uma curadoria de conteúdo para dar superpoderes à sua IA." : "Ferramentas por categoria, com links oficiais.",
      href: destination === "home" ? "/comunidade#ferramentas" : "/membros/ferramentas",
      action: destination === "home" ? "Conhecer ferramentas" : "Abrir ferramentas",
    }] : []),
    ...(destination === "members" ? [
      {
        artwork: "implementacao",
        name: "Trilha de Implementação",
        text: "Aplique IA ao seu projeto com atividades práticas.",
        href: "/membros/trilha#implementacao",
        action: "Ver implementação",
      },
      {
        artwork: "trilha",
        name: "Trilha de Aprendizagem",
        text: "Ainda não há aulas publicadas.",
        href: "/membros/trilha#aprendizagem",
        action: "Ver aprendizagem",
      },
    ] : []),
    ...(destination !== "home" ? [{
      artwork: "eventos",
      name: "Eventos",
      text: "Próximos encontros, fotos e vídeos.",
      href: EVENTS_PATH,
      action: "Abrir eventos",
    }] : []),
  ];

  const directory = destination === "members";
  const memberOrder = ["ferramentas", "perks", "eventos", "radar", "implementacao", "trilha"];
  const displayedCards = directory ? cards.toSorted((first, second) =>
    memberOrder.indexOf(first.artwork) - memberOrder.indexOf(second.artwork)) : cards;
  return <ul className={directory ? styles.memberResources : styles.pillarGrid} aria-label={directory ? "Recursos da comunidade" : undefined}>
    {displayedCards.map(card => (
      <li data-ap-card={directory ? undefined : "resource"} data-ap-icon={card.artwork} className={styles.pillar} key={card.artwork}>
        <h3>{card.name}</h3>
        <p>{card.text}</p>
        <Link prefetch={false} href={card.href}>{card.action}</Link>
      </li>
    ))}
  </ul>;
}
