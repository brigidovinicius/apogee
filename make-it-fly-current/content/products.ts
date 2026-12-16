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
  checkoutLabel?: string;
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
  faq: { question: string; answer: string; link?: { label: string; url: `https://${string}` } }[];
  offer: {
    includes: string[];
    interestTitle: string;
    interestText: string;
    announcedPriceInCents?: number;
    checkout?: { priceInCents: number; url: `https://${string}` };
  };
};

export function productTitle({ text, emphasis }: ProductTitle) {
  return emphasis ? `${text} ${emphasis}` : text;
}

export const AI_TEAM_PRICE_CENTS = 9700;
export const AI_TEAM_SLUG = "sua-equipe-de-funcionarios-ia";
const aiTeam: Product = {
  slug: AI_TEAM_SLUG,
  title: { text: "Sua equipe de", emphasis: "funcionários IA" },
  category: "Treinamento online com a Rosa",
  subject: "Grok Bot",
  theme: "bot",
  description: "Configure o Grok Bot para priorizar mensagens, apontar conflitos na agenda e preparar respostas para sua revisão.",
  action: "Ver oferta",
  checkoutLabel: "Adquirir Treinamento Grook bot",
  demo: {
    team: [
      {
        name: "Patrocínios",
        summary: "Pesquisa possíveis parceiros e prepara a primeira abordagem.",
        headline: "Quem pode apoiar o evento?",
        detail: "3 empresas para avaliar",
        greeting: "Que tipo de parceiro você procura?",
        request: "Na minha lista, encontre empresas que já apoiaram eventos de tecnologia em Florianópolis. Prepare uma abordagem e aguarde minha aprovação.",
        reply: "Encontrei três empresas com esse perfil. Separei os eventos que cada uma apoiou e escrevi uma mensagem para você revisar.",
      },
      {
        name: "Conteúdo",
        summary: "Transforma uma ideia em roteiro e legenda no tom da sua marca.",
        headline: "Post para o próximo encontro",
        detail: "Que tarefa você delegaria a um bot?",
        greeting: "O que vamos divulgar hoje?",
        request: "Escreva uma legenda curta para o encontro de IA da Apogee. Abra com uma pergunta e deixe o texto em rascunho.",
        reply: "Que tarefa você delegaria a um bot? Traga um exemplo da sua rotina para o próximo encontro da Apogee. Vamos testar juntos.",
      },
      {
        name: "E-mail",
        summary: "Prioriza mensagens e deixa as respostas em rascunho.",
        headline: "O que preciso responder hoje?",
        detail: "A proposta vence às 17h.",
        greeting: "Como você quer organizar sua caixa de entrada?",
        request: "Separe os e-mails não lidos por urgência. Rascunhe respostas para os que têm prazo hoje e aguarde minha aprovação.",
        reply: "A proposta de patrocínio vence hoje às 17h. Deixei a resposta em rascunho. Os outros dois e-mails são informes e não pedem resposta.",
      },
    ],
  },
  facts: [
    { icon: "layers", label: "Programa", value: "3 módulos" },
    { icon: "book", label: "Exercícios", value: "40 práticas" },
    { icon: "level", label: "Exemplos", value: "27 agentes" },
    { icon: "payment", label: "Compra única", value: (AI_TEAM_PRICE_CENTS / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) },
  ],
  about: {
    label: "Sobre o curso",
    title: { text: "O que precisa", emphasis: "da sua atenção?" },
    text: "Um orçamento vence ao meio-dia, uma reunião mudou de sala e chegou uma newsletter. Por onde começar? No treinamento, você ensina um agente a separar os prazos dos informes e a preparar uma resposta. Depois, muda um prazo e testa de novo para conferir se ele entendeu a regra.",
  },
  sample: {
    title: "Seu primeiro bot de e-mail",
    steps: [
      {
        title: "Defina a função",
        text: "Comece com uma tarefa que você repete todos os dias.",
        example: "Organize meus e-mails por prioridade. Separe o que é urgente, o que precisa de resposta e o que é só para leitura. Não envie nada.",
      },
      {
        title: "Teste com um exemplo",
        text: "Experimente com mensagens fictícias antes de conectar o Gmail.",
        example: "Recebi uma proposta que vence hoje às 17h, um convite sem prazo e uma newsletter. O que devo responder primeiro? Explique por quê.",
      },
      {
        title: "Revise antes de enviar",
        text: "Peça um rascunho e confira se o bot respeita os limites.",
        example: "Escreva uma resposta curta pedindo mais um dia para avaliar a proposta. Não aceite condições nem envie a mensagem. Mostre o rascunho para eu revisar.",
      },
    ],
  },
  references: [
    { label: "Grok Bot", url: "https://grok.com/product/bot" },
    { label: "Primeiros passos", url: "https://docs.grok.com/grok-bot/get-started" },
    { label: "Rotinas e gatilhos", url: "https://docs.grok.com/grok-bot/routine-triggers" },
    { label: "Grok Build", url: "https://docs.grok.com/build/overview" },
    { label: "SpaceX Super Intelligence", url: "https://spacexsi.com/" },
  ],
  contentsTitle: { text: "O que você vai", emphasis: "aprender" },
  contents: [
    {
      title: "O que é um agente?",
      items: [
        "Compare uma conversa com a IA e uma tarefa que o agente pode repetir por você.",
        "Simule uma equipe e decida quais ações precisam da sua aprovação.",
      ],
    },
    {
      title: "Como montar e operar o Grok Bot",
      items: [
        "Configure seu primeiro agente com um pedido em texto ou áudio. Teste a triagem de mensagens antes de conectar sua caixa de entrada.",
        "Explore 40 práticas, do básico ao avançado, para conectar aplicativos, criar rotinas e coordenar agentes.",
      ],
    },
    {
      title: "Quais agentes criar?",
      items: [
        "Escolha entre 27 exemplos em seis áreas, de pesquisa e viagens à criação de conteúdo.",
        "Copie o roteiro de uma tarefa, teste com dados fictícios e adapte as instruções à sua rotina.",
      ],
    },
  ],
  faq: [
    { question: "O que recebo ao comprar?", answer: "Você recebe o treinamento em texto, com exercícios interativos, simulações e instruções para copiar e adaptar. Você mesmo configura os agentes na sua conta do Grok. A compra não inclui um serviço de implantação." },
    {
      question: "Além do curso, pago mais alguma coisa?",
      answer: "Você pode ler os módulos e praticar com as simulações da Apogee sem contratar o Grok. Para usar os agentes no Grok Bot, confira os recursos disponíveis no seu plano. Qualquer assinatura do Grok é paga à parte.",
      link: { label: "Consultar os planos do Grok", url: "https://grok.com/pricing" },
    },
    { question: "O treinamento tem videoaulas?", answer: "O treinamento disponível hoje é em texto, com simulações e exercícios interativos. Você pode fazer os três módulos sem assistir a vídeos." },
    { question: "Preciso saber programar?", answer: "Não. Você começa com instruções em português, testa com exemplos e ajusta o pedido até obter o resultado que espera." },
    { question: "Já assino a Comunidade Apogee. Preciso comprar?", answer: "Não. O Capítulo 2 já faz parte da assinatura anual ativa. Se você usa a conta gratuita, a compra avulsa libera apenas os três módulos desse capítulo e mantém seus recursos gratuitos." },
    { question: "Como vou acessar o treinamento?", answer: "Após a confirmação do pagamento, abra o link enviado por e-mail. Entre ou crie uma conta gratuita na Apogee com o mesmo endereço da compra. Confirme o e-mail, se necessário, e selecione “Começar curso”. Para retomar, abra “Meu curso” na área de membros." },
  ],
  offer: {
    announcedPriceInCents: AI_TEAM_PRICE_CENTS,
    interestTitle: "Compra indisponível no momento",
    interestText: "Tente novamente mais tarde. Se já pagou, consulte o e-mail da compra ou fale com a Apogee.",
    includes: [
      "3 módulos em texto no Capítulo 2 da Trilha de Implementação",
      "40 práticas para configurar e testar sua equipe",
      "Roteiros de 27 agentes para copiar e adaptar",
      "Simulações interativas e progresso salvo na sua conta",
    ],
  },
};

const products: Product[] = [aiTeam];

export function findProduct(slug: string) {
  return products.find(product => product.slug === slug);
}
