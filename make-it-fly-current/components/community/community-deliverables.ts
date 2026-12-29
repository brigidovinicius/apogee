import { MONTHLY_DETAIL_LIMIT } from "@/content/community-offer";
import { educationTracks } from "@/lib/deliverables/education-tracks";

export type PublishedResources = { ferramentas: boolean };

export const COMMUNITY_SALES_DELIVERABLES = [
  {
    id: "experiencias",
    label: "Workshops e encontros",
    description: "Pratique IA em grupo e troque ideias sobre o seu projeto.",
    artwork: "eventos",
    image: "/media/community/workshop-colaboracao.webp",
    imageAlt: "Participantes do workshop em Florianópolis trabalhando juntos em um notebook.",
    example: "Codex Community em Florianópolis",
    access: "Assista à gravação gratuita do workshop ou veja os álbuns dos encontros da Apogee.",
    href: "#participar",
    action: "Ver os encontros",
  },
  {
    id: "ferramentas",
    label: "Caixa de Ferramentas",
    description: "Use prompts prontos para criar diagramas ou legendar vídeos.",
    artwork: "estojo-aberto",
    image: "/media/community/home-ferramentas.webp",
    imageAlt: "Ficha do Excalidraw na Caixa de Ferramentas, com um pedido para copiar.",
    example: "Do rascunho ao diagrama no Excalidraw",
    access: "No plano anual, você acessa a seleção de aplicativos, repositórios de código e skills da Apogee, com instruções para começar.",
    href: "#plano-anual",
    action: "Ver plano anual",
    member: { href: "/membros/ferramentas", action: "Abrir a Caixa" },
  },
  {
    id: "radar",
    label: "Radar de Oportunidades",
    description: "Encontre bolsas, vagas, eventos e competições para o seu perfil.",
    artwork: "antena",
    image: "/media/community/home-radar.webp",
    imageAlt: "Exemplo de competição no Radar, a Microsoft Imagine Cup 2027.",
    example: "Salve o prazo de inscrição na agenda",
    access: `Consulte os detalhes de até ${MONTHLY_DETAIL_LIMIT} oportunidades por mês na conta gratuita ou quantas quiser no plano anual.`,
    href: "/oportunidades",
    action: "Explorar o Radar",
  },
  {
    id: "perks",
    label: "Benefícios de parceiros",
    description: "Veja descontos em hospedagem e créditos para o seu projeto.",
    artwork: "carteira",
    image: "/media/community/home-beneficios.webp",
    imageAlt: "Exemplo de desconto em hospedagem no catálogo de Benefícios.",
    example: "Exemplo de desconto em hospedagem",
    access: `Consulte até ${MONTHLY_DETAIL_LIMIT} ofertas por mês na conta gratuita. No plano anual, as consultas são ilimitadas. O resgate exige assinatura e segue as regras de cada parceiro.`,
    href: "/beneficios",
    action: "Explorar Benefícios",
  },
  {
    id: "trilha",
    label: "Curso de agentes de IA",
    description: "Ensine o Grok Bot a separar e-mails urgentes e sugerir respostas.",
    artwork: "chave-engrenagem",
    example: educationTracks.implementacao.name,
    access: "O plano anual inclui os 3 módulos de Equipe IA, com 40 práticas e 27 exemplos de agentes. As simulações dispensam a assinatura do Grok, cobrada à parte.",
    href: "#plano-anual",
    action: "Conhecer o plano anual",
    member: { href: educationTracks.implementacao.href, action: "Abrir a Trilha de Implementação" },
  },
] as const;

export function availableDeliverables(resources: PublishedResources) {
  return COMMUNITY_SALES_DELIVERABLES.filter(item => item.id !== "ferramentas" || resources.ferramentas);
}
