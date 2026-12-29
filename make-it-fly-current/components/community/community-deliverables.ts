import {
  BookOpen, BriefcaseBusiness, Captions, ChartColumn, Cloud, CodeXml,
  GraduationCap, Search, ShoppingBag, Sparkles, TicketPercent,
} from "lucide-react";
import { MONTHLY_DETAIL_LIMIT } from "@/content/community-offer";
import { educationTracks } from "@/lib/deliverables/education-tracks";

export type PublishedResources = { ferramentas: boolean };

export const COMMUNITY_SALES_DELIVERABLES = [
  {
    id: "experiencias",
    label: "Workshops e encontros",
    description: "Pratique IA em grupo e troque ideias sobre o seu projeto.",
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
    description: "Uma curadoria de aplicativos, projetos de código e skills de IA por tarefa.",
    artwork: "estojo-aberto",
    example: "Curadoria de soluções para o seu projeto",
    intro: "A Apogee seleciona aplicativos, repositórios de código e skills de IA de acordo com o que você quer fazer.",
    examples: [
      { icon: Captions, title: "Legendar um vídeo", text: "Gere e revise as legendas em um aplicativo como o CapCut." },
      { icon: ChartColumn, title: "Montar um painel de vendas", text: "Use o código do Perspective para transformar uma planilha em gráficos interativos." },
      { icon: Search, title: "Pesquisar um mercado", text: "Use uma skill para orientar a IA a comparar concorrentes e organizar os resultados." },
    ],
    access: "O plano anual inclui a curadoria completa, com instruções de uso e prompts para copiar.",
    href: "#plano-anual",
    action: "Ver plano anual",
    member: { href: "/membros/ferramentas", action: "Abrir a Caixa" },
  },
  {
    id: "radar",
    label: "Radar de Oportunidades",
    description: "Filtre bolsas, vagas, eventos e competições por área de interesse.",
    artwork: "antena",
    example: "Descubra onde você pode se inscrever",
    intro: "Confira os requisitos, consulte a fonte oficial e salve as datas na agenda. Veja o que buscar em cada oportunidade.",
    examples: [
      { icon: GraduationCap, title: "Bolsa de pesquisa", text: "Meu curso é aceito? Qual é o valor do auxílio?" },
      { icon: CodeXml, title: "Hackathon de IA", text: "Até quando posso inscrever a equipe? Em que dia acontece o desafio?" },
      { icon: BriefcaseBusiness, title: "Estágio em tecnologia", text: "A vaga é remota? Que experiência preciso ter?" },
    ],
    access: `Veja os detalhes de até ${MONTHLY_DETAIL_LIMIT} oportunidades por mês na conta gratuita. No plano anual, as consultas são ilimitadas.`,
    href: "/oportunidades",
    action: "Explorar o Radar",
  },
  {
    id: "perks",
    label: "Benefícios e parcerias",
    description: "Encontre promoções, descontos e créditos para assinaturas e compras.",
    example: "Economize em assinaturas e compras",
    intro: "A curadoria da Apogee reúne promoções de parceiros para quem quer estudar, criar ou manter um projeto.",
    examples: [
      { icon: TicketPercent, title: "Assinaturas", text: "Descontos em planos de ferramentas de design e produtividade." },
      { icon: ShoppingBag, title: "Compras", text: "Condições especiais para registrar o domínio do seu site." },
      { icon: Cloud, title: "Serviços de nuvem", text: "Créditos para hospedar e testar seu aplicativo." },
    ],
    access: "Assinantes da Apogee podem resgatar os benefícios. Confira quem tem direito, a validade e como usar cada oferta.",
    href: "/beneficios",
    action: "Ver ofertas e condições",
  },
  {
    id: "trilha",
    label: "Trilhas de Implementação e Aprendizagem",
    description: "Aprenda a criar agentes para seus projetos. Os módulos sobre fundamentos de IA estão em preparação.",
    example: "O que você aprende em cada trilha",
    examples: [
      {
        icon: Sparkles,
        title: educationTracks.implementacao.name,
        text: "No capítulo Equipe IA, já disponível, você aprende a criar e coordenar agentes. Um deles pode identificar e-mails urgentes e preparar respostas para você revisar.",
        modules: [
          { title: "Instalação", text: "Instale o Grok Bot e confira se você tem acesso." },
          { title: "Configuração", text: "Escolha uma tarefa, defina o que o agente deve entregar e quais ações precisam da sua aprovação." },
          { title: "Validação", text: "Teste com dados fictícios e confira se o agente pede ajuda quando falta uma informação." },
        ],
        upcoming: "Os capítulos sobre como publicar seu primeiro projeto na web e emitir notas fiscais com IA estão em preparação.",
      },
      {
        icon: BookOpen,
        title: educationTracks.aprendizagem.name,
        text: "Estamos preparando os primeiros módulos sobre os fundamentos da IA. Você vai aprender a descrever uma tarefa, dar contexto e mostrar um exemplo da resposta que espera.",
      },
    ],
    access: "O plano anual inclui os 3 módulos de Equipe IA, com 40 práticas e 27 roteiros de agentes. Você pode fazer as simulações sem assinar o Grok, cobrado à parte.",
    href: "#plano-anual",
    action: "Conhecer o plano anual",
    member: { href: educationTracks.implementacao.href, action: "Abrir a Trilha de Implementação" },
  },
] as const;

export function availableDeliverables(resources: PublishedResources) {
  return COMMUNITY_SALES_DELIVERABLES.filter(item => item.id !== "ferramentas" || resources.ferramentas);
}
