export type PublishedResources = { ferramentas: boolean };

export const COMMUNITY_SALES_DELIVERABLES = [
  {
    id: "experiencias",
    label: "Experiências no mundo real",
    description: "Experimente IA nos workshops e fique pra conversa. O papo pode ir de negócios a astronomia.",
    image: "/design-system/recursos/eventos.webp",
    imageAlt: "",
    href: "#participar",
    action: "Ver os encontros",
  },
  {
    id: "ferramentas",
    label: "Caixa de Ferramentas",
    description: "Uma curadoria de repositórios e skills que dão superpoderes à sua IA.",
    image: "/design-system/recursos/estojo-aberto.webp",
    imageAlt: "",
    href: "#plano-anual",
    action: "Ver plano com a Caixa",
  },
  {
    id: "radar",
    label: "Radar de Oportunidades",
    description: "Descubra eventos, competições, bolsas e vagas que têm a ver com você.",
    image: "/media/community/home-radar.webp",
    imageAlt: "Exemplo de competição no Radar, a Microsoft Imagine Cup 2027.",
    href: "/oportunidades",
    action: "Explorar o Radar",
  },
  {
    id: "perks",
    label: "Benefícios",
    description: "Encontre benefícios que fazem sentido para você.",
    image: "/media/community/home-beneficios.webp",
    imageAlt: "Exemplo de uma oferta de hospedagem no catálogo de Benefícios.",
    href: "/beneficios",
    action: "Explorar Benefícios",
  },
] as const;

export function availableDeliverables(resources: PublishedResources) {
  return COMMUNITY_SALES_DELIVERABLES.filter(item => item.id !== "ferramentas" || resources.ferramentas);
}
