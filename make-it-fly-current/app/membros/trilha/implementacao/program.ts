import "server-only";

export const modules = [
  {
    id: "equipe-1", title: "O que é um agente?", label: "Conceitos",
    description: "Acompanhe uma inscrição em um congresso para entender o que delegar e quando intervir.",
  },
  {
    id: "equipe-2", title: "Como montar e operar o Grok Bot", label: "Grok Bot",
    description: "Configure o primeiro bot e teste 40 práticas, da conversa por voz à coordenação de uma equipe.",
  },
  {
    id: "equipe-3", title: "Quais agentes criar?", label: "Casos de uso",
    description: "Escolha entre 27 funções em seis áreas e leve um roteiro pronto para testar o seu agente.",
  },
];

export const milestones = [
  ["02 fev 2025", "Vibe coding", "Andrej Karpathy descreve no X como cria programas conversando com o Cursor."],
  ["Nov 2025", "OpenClaw", "O projeto nasce como Clawdbot. Em janeiro de 2026 vira Moltbot no dia 27 e OpenClaw no dia 30."],
  ["12 mar 2026", "Hermes Agent", "A Nous Research apresenta seu agente."],
  ["Ago 2026", "Instinct", "A startup abre o acesso por convite."],
  ["11 ago 2026", "Grok Bot", "A SpaceXSI, equipe por trás do chat Grok, lança o agente."],
  ["14 ago 2026", "Cursor e SpaceX", "A SpaceX conclui a compra da empresa de programação com IA. O Grok Bot continua como produto independente."],
  ["08 set 2026", "Muse", "Agente da Meta."],
  ["28 set 2026", "Manus Cue", "Agente da Manus."],
  ["29 set 2026", "Dots", "Agente da OpenAI."],
  ["21 out 2026", "Claude Duet", "A Anthropic apresenta uma prévia."],
  ["11 nov 2026", "Grok Bot 1.0", "O agente chega à versão 1.0."],
  ["30 nov 2026", "Grok Build", "O Cursor adota o nome Grok Build para os produtos de programação. Essa conta também dá acesso ao Grok Bot."],
  ["14 dez 2026", "Gemini", "O Google apresenta um novo agente."],
];

export const volume = [
  ["Mar", 1], ["Abr", 1.8], ["Mai", 4.6], ["Jun", 9.8],
  ["Jul", 21], ["Ago", 57], ["Set", 104], ["Out", 195],
] as const;

export const tutorial = "https://youtu.be/9PEVcRB-D54";
export const boss = "https://x.ai/bot/3PfrUkn-FSAQHLWGd2S5X";

export const studies = [
  ["OpenAI · 15 jan 2026 · Leitura principal", "Guia prático para construir agentes", "https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/"],
  ["Anthropic · 15 dez 2026 · Leitura principal", "Evidências do uso de agentes em escala", "https://www.anthropic.com/institute/scaling-agents"],
  ["Anthropic · 24 jun 2026", "Como combinar pessoas e agentes na mesma equipe", "https://claude.com/resources/articles/building-effective-human-agent-teams"],
  ["Sequoia · 14 jan 2026", "O debate sobre a inteligência artificial geral em 2026", "https://sequoiacap.com/article/2026-this-is-agi/"],
  ["Dwarkesh Podcast · 17 out 2025", "A previsão de Karpathy para a inteligência artificial geral", "https://www.dwarkesh.com/p/andrej-karpathy"],
  ["Latent Space · 17 jun 2025", "Software 3.0, com Andrej Karpathy", "https://latent.space/p/s3/"],
  ["Microsoft · 23 abr 2025", "Work Trend Index 2025 e a organização das empresas", "https://blogs.microsoft.com/blog/2025/04/23/the-2025-annual-work-trend-index-the-frontier-firm-is-born/"],
  ["Business Insider · 07 dez 2026", "Sam Altman e as startups com equipes de agentes", "https://www.businessinsider.com/sam-altman-openai-agents-startups-future-economy-business-2026-12"],
  ["a16z · 04 nov 2026 · Descrição do episódio", "Agentes que fazem compras, planejam e conversam", "https://a16z.com/podcast/the-new-ai-agents-that-shop-plan-and-gossip/"],
  ["Google · 14 dez 2026", "Apresentação do agente Gemini", "https://blog.google/innovation-and-ai/products/gemini-app/new-gemini-agent/"],
  ["TechCrunch · 15 dez 2026", "Quando agentes geram trabalho desnecessário", "https://techcrunch.com/2026/12/15/ai-agents-are-running-into-a-busywork-problem/"],
  ["MIT Technology Review · 29 out 2026", "Como acompanhar as ações dos agentes em tempo real", "https://www.technologyreview.com/2026/10/29/1147824/monitor-ai-agents-actions-real-time/"],
];

export const contextLinks = [
  ["Grok · 30 nov 2026", "A mudança de Cursor para Grok Build", "https://grok.com/news/cursor-is-now-grok-build"],
  ["Bloomberg Law · 14 ago 2026", "A aquisição do Cursor pela SpaceX", "https://news.bloomberglaw.com/mergers-and-acquisitions/spacex-completes-its-60-billion-cursor-acquisition"],
  ["Rafa Voss · 22 out 2026", "Análise do Claude Duet", "https://youtu.be/aAEe9Ua8oyc"],
  ["Andrej Karpathy · 02 fev 2025", "A origem do termo vibe coding", "https://x.com/karpathy/status/1886192184808149383"],
  ["Documentação", "Conheça o Grok Bot", "https://docs.grok.com/grok-bot/overview"],
  ["Documentação", "Como funciona um bot de equipe", "https://docs.grok.com/grok-bot/team-bots"],
];

export const resources = [
  ["Vagner Mazzeo · Tutorial de referência", "Grok Bot do básico ao avançado", tutorial],
  ["Material do tutorial", "PDF de prompts e bot de prospecção pelo WhatsApp", "https://claude.ai/artifact/8AthunTuihDWCRrFrcMgQV"],
  ["Divulgação do autor", "MazyOS", "https://go.mazyos.com.br/unico-tutorial-de-grok-bot-que-voce-precisa-ver"],
  ["Vídeo relacionado", "Prospecção com Claude e Grok Bot", "https://youtu.be/MOluZHvWLqY?si=2BhBUHIYifIdX8vE"],
  ["Vídeo relacionado", "Tutorial de Claude Code em português", "https://www.youtube.com/watch?v=Vo5ePeM3C3U"],
];

export const managers = [
  ["Vendas", "Outbound Prospecting, Account Research Desk, Sales Call Coach"],
  ["Marketing", "Copy Humanizer, Product Marketer, SEO & AEO Desk, Clip Bot, Paid Media Report Desk"],
  ["Finanças", "Haggle Bot, Credit Card Max"],
  ["Operação", "Executive Assistant, Projects Manager, Meeting Recap Deck, Event Producer"],
  ["Pesquisa", "Researchy, Market Researcher, Overheard"],
];
