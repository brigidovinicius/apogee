export type ProductTitle = { text: string; emphasis?: string };

type SampleStep = { title: string; text: string; example: string };

export type Product = {
  slug: string;
  title: ProductTitle;
  category: string;
  subject: string;
  theme?: "bot";
  demo?: {
    team: {
      name: string;
      greeting: string;
      request: string;
      reply: string;
      summary?: string;
      headline?: string;
      detail?: string;
    }[];
  };
  cover?: string;
  description: string;
  action: string;
  facts: {
    icon: "layers" | "level" | "monitor" | "payment" | "book" | "clock";
    label: string;
    value: string;
  }[];
  about: {
    label: string;
    title: ProductTitle;
    text: string;
    illustration?: string;
    alt?: string;
  };
  sample?: {
    title: string;
    steps: [SampleStep, ...SampleStep[]];
  };
  references?: { label: string; url: `https://${string}` }[];
  contentsTitle: ProductTitle;
  contents: { title: string; items: string[] }[];
  faq: { question: string; answer: string }[];
  offer: {
    includes: string[];
    interestTitle: string;
    interestText: string;
    announcedPriceInCents?: number;
    // Supply the price and a product-specific payment link together when sales open.
    checkout?: { priceInCents: number; url: `https://${string}` };
  };
};

export function productTitle({ text, emphasis }: ProductTitle) {
  return emphasis ? `${text} ${emphasis}` : text;
}

// Keep checkout unset until the lessons and fulfillment have been verified.
export const AI_TEAM_PRICE_CENTS = 13700;
export const AI_TEAM_SLUG = "sua-equipe-de-funcionarios-ia";
const aiTeam: Product = {
  slug: AI_TEAM_SLUG,
  title: { text: "Sua equipe de", emphasis: "funcionários IA" },
  category: "Curso online",
  subject: "Grok Bot",
  theme: "bot",
  description: "Crie três assistentes no Grok Bot, da SpaceX Super Intelligence, para pesquisar, escrever e atender seus clientes.",
  action: "Quero ser avisado",
  demo: {
    team: [
      {
        name: "Pesquisa",
        summary: "Consulta as fontes da SpaceX e reúne os fatos que vão entrar no boletim.",
        headline: "O que a Dragon leva?",
        detail: "Pessoas e cargas",
        greeting: "Vou reunir as informações para o boletim da SpaceX. O que você quer saber sobre a Dragon?",
        request: "O que a Dragon leva para a Estação Espacial Internacional?",
        reply: "A SpaceX usa versões da Dragon para levar astronautas ou cargas à estação. A cápsula também pode trazer experimentos científicos de volta à Terra.",
      },
      {
        name: "Redação",
        summary: "Transforma a pesquisa em um texto curto e pede sua aprovação.",
        headline: "Boletim da SpaceX",
        detail: "Uma viagem de ida e volta ao espaço",
        greeting: "Recebi a pesquisa sobre a Dragon. Qual é o público do boletim?",
        request: "Escreva para quem está acompanhando a SpaceX pela primeira vez.",
        reply: "Uma viagem de ida e volta ao espaço. A Dragon leva astronautas ou suprimentos até a estação espacial. Na viagem de volta, pode trazer experimentos para os cientistas analisarem na Terra.",
      },
      {
        name: "Atendimento",
        summary: "Usa a edição aprovada para responder às dúvidas dos leitores.",
        headline: "Toda Dragon leva astronautas?",
        detail: "Há uma versão só para cargas.",
        greeting: "O boletim está pronto. Qual dúvida dos leitores vamos responder?",
        request: "Um leitor perguntou se toda Dragon leva astronautas.",
        reply: "Nem toda Dragon leva astronautas. A SpaceX também usa uma versão de carga para transportar suprimentos e experimentos científicos. Quer que eu inclua essa resposta no boletim?",
      },
    ],
  },
  facts: [
    { icon: "monitor", label: "Formato", value: "100% online" },
    { icon: "layers", label: "Conteúdo", value: "4 módulos" },
    { icon: "level", label: "Nível", value: "Iniciante" },
    { icon: "payment", label: "Compra única", value: (AI_TEAM_PRICE_CENTS / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) },
  ],
  about: {
    label: "Sobre o curso",
    title: { text: "Uma missão.", emphasis: "Três assistentes." },
    text: "No Grok Bot, você vai criar uma equipe para produzir um boletim sobre a cápsula Dragon da SpaceX. Um bot pesquisa nas fontes oficiais, outro escreve e o terceiro prepara respostas para os leitores. Você revisa a edição e adapta a rotina ao seu negócio.",
  },
  sample: {
    title: "A Dragon em três passos",
    steps: [
      {
        title: "Pesquisa",
        text: "Crie um bot de pesquisa no Grok Bot. Dê a ele uma fonte e diga como apresentar os fatos para a equipe.",
        example: "Consulte https://www.spacex.com/vehicles/dragon e liste três fatos sobre a cápsula Dragon. Inclua o trecho que sustenta cada fato. Se não conseguir acessar a página, me avise.",
      },
      {
        title: "Redação",
        text: "Depois de conferir os trechos, passe a pesquisa ao bot de redação. Defina o leitor e o tamanho do boletim.",
        example: "Use os três fatos que aprovei para explicar a função da Dragon a quem acompanha a SpaceX pela primeira vez. Escreva um título e até 80 palavras. Cite a fonte.",
      },
      {
        title: "Atendimento",
        text: "Entregue a edição revisada ao terceiro bot e teste o que acontece quando alguém pergunta algo que o boletim não explica.",
        example: "Prepare respostas curtas para três dúvidas de leitores sobre a Dragon. Use apenas o boletim aprovado. Marque o que precisa de confirmação e aguarde minha revisão antes de enviar.",
      },
    ],
  },
  references: [
    { label: "Grok Bot", url: "https://grok.com/product/bot" },
    { label: "Primeiros passos", url: "https://docs.grok.com/grok-bot/get-started" },
    { label: "SpaceX Super Intelligence", url: "https://spacexsi.com/" },
    { label: "Dragon da SpaceX", url: "https://www.spacex.com/vehicles/dragon" },
    { label: "Grok", url: "https://grok.com/product/grok" },
  ],
  contentsTitle: { text: "O que você vai", emphasis: "aprender" },
  contents: [
    { title: "Configuração do Grok Bot", items: ["Configurar o aplicativo e criar um bot com nome e função", "Definir o que ele deve lembrar e quais ações exigem sua aprovação"] },
    { title: "Pesquisa com fontes da SpaceX", items: ["Orientar o bot a pesquisar a cápsula Dragon no site da SpaceX", "Conferir cada afirmação com a fonte e identificar informações ausentes"] },
    { title: "Da pesquisa ao atendimento", items: ["Passar a pesquisa aprovada para o bot de redação", "Usar o boletim para preparar respostas às dúvidas dos leitores"] },
    { title: "Habilidades e rotinas no Grok Bot", items: ["Salvar as instruções testadas como uma habilidade reutilizável", "Agendar uma rotina semanal e revisar o resultado antes da publicação"] },
  ],
  faq: [
    { question: "Preciso saber programar?", answer: "Você pode começar sem experiência em programação. Os exercícios usam instruções em linguagem natural no aplicativo Grok Bot." },
    { question: "O curso é da Apogee ou da SpaceX?", answer: "A Apogee criou este curso de forma independente. O Grok Bot é a ferramenta da SpaceX Super Intelligence usada nas aulas. A cápsula Dragon é o tema do projeto prático." },
    { question: "O acesso ao Grok Bot está incluído?", answer: "Não. Para fazer os exercícios, você precisa do aplicativo e de uma conta com um plano que dê acesso ao Grok Bot. Confira os planos compatíveis no guia Primeiros passos antes da compra." },
    { question: "Preciso assinar a Comunidade Apogee?", answer: "Não. A compra do curso é avulsa e independente da assinatura da comunidade." },
    { question: "Como vou acessar as aulas?", answer: "Quando as inscrições abrirem, você poderá comprar o curso nesta página. Após a confirmação do pagamento, a Apogee enviará um link para validar seu acesso. Entre ou crie sua conta com o mesmo e-mail usado na compra." },
    { question: "Posso usar a equipe em outro projeto?", answer: "Sim. Você pode trocar o tema e as fontes para criar um boletim do seu setor ou preparar respostas sobre seus produtos. Você decide o que aprovar antes de enviar." },
  ],
  offer: {
    announcedPriceInCents: AI_TEAM_PRICE_CENTS,
    interestTitle: "Inscrições fechadas",
    interestText: "Pagamento único, sem assinatura. Para receber um aviso quando as inscrições abrirem, envie o e-mail que preparamos para você.",
    includes: ["Quatro módulos práticos sobre o Grok Bot", "Instruções para três bots especializados", "Projeto de boletim com fontes da SpaceX"],
  },
};

const products: Product[] = [aiTeam];

export function findProduct(slug: string) {
  return products.find(product => product.slug === slug);
}
