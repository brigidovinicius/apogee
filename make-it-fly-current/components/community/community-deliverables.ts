export type PublishedResources = { ferramentas: boolean };

export const COMMUNITY_SALES_DELIVERABLES = [
  {
    id: "radar",
    label: "Radar de Oportunidades",
    description: "Encontre eventos, vagas, bolsas e editais com prazos e fontes oficiais.",
    image: "/media/community/home-radar.webp",
    imageAlt: "Exemplo de oportunidade de competição no Radar, o Imagine Cup.",
    href: "/oportunidades",
    action: "Explorar o Radar",
  },
  {
    id: "ferramentas",
    label: "Caixa de Ferramentas",
    description: "Encontre ferramentas, skills e prompts por tarefa, como o Excalidraw para transformar uma ideia em diagrama.",
    image: "/media/community/home-ferramentas.webp",
    imageAlt: "Prévia do Excalidraw na Caixa de Ferramentas.",
    href: "#plano-anual",
    action: "Ver acesso à Caixa",
  },
  {
    id: "trilha",
    label: "Trilha de Aprendizagem",
    description: "Siga guias passo a passo, como a atividade que vai do primeiro prompt ao primeiro deploy.",
    image: "/media/community/home-trilha.webp",
    imageAlt: "Prévia do guia de primeiro deploy na Trilha de Aprendizagem.",
    href: "#plano-gratuito",
    action: "Ver acesso à Trilha",
  },
  {
    id: "perks",
    label: "Benefícios",
    description: "Encontre descontos e créditos de parceiros. Cada oferta tem suas próprias condições de resgate.",
    image: "/media/community/home-beneficios.webp",
    imageAlt: "Exemplo de uma oferta de hospedagem no catálogo de Benefícios.",
    href: "/beneficios",
    action: "Explorar Benefícios",
  },
] as const;

export function availableDeliverables(resources: PublishedResources) {
  return COMMUNITY_SALES_DELIVERABLES.filter(item => item.id !== "ferramentas" || resources.ferramentas);
}
