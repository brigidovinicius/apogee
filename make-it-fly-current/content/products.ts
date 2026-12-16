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
  faq: { question: string; answer: string; link?: { label: string; url: `https://${string}` } }[];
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
export const AI_TEAM_PRICE_CENTS = 9700;
export const AI_TEAM_SLUG = "sua-equipe-de-funcionarios-ia";
const aiTeam: Product = {
  slug: AI_TEAM_SLUG,
  title: { text: "Sua equipe de", emphasis: "funcionários IA" },
  category: "Curso online com a Rosa",
  subject: "Grok Bot",
  theme: "bot",
  description: "Aprenda a delegar tarefas ao Grok Bot, da triagem de e-mails à busca de patrocínios. Você decide o que cada bot pode fazer sozinho.",
  action: "Quero ser avisado",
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
    { icon: "book", label: "Formato", value: "Texto e prática" },
    { icon: "clock", label: "Exercícios", value: "40 práticas" },
    { icon: "payment", label: "Compra única", value: (AI_TEAM_PRICE_CENTS / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) },
  ],
  about: {
    label: "Sobre o curso",
    title: { text: "Um bot para", emphasis: "cada função" },
    text: "Cole o prompt da Apogee no Grok Bot e conte sua rotina por áudio. Ele sugere uma equipe de até três bots. Você escolhe as funções, conecta os aplicativos e define quais ações exigem sua aprovação.",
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
      title: "Seu primeiro bot",
      items: [
        "Teste uma equipe simulada e decida quando um agente precisa da sua aprovação.",
        "Escolher o que delegar a cada bot e quando usar o chat ou o Grok Build.",
      ],
    },
    {
      title: "Aplicativos, rotinas e aprovações",
      items: [
        "Conectar aplicativos e definir o que cada bot pode acessar e fazer.",
        "Salvar uma tarefa como habilidade e iniciar uma rotina quando chegar um e-mail com uma palavra-chave.",
      ],
    },
    {
      title: "27 exemplos de agentes",
      items: [
        "Adaptar exemplos de captação de patrocínios, redes sociais, agenda e monitoramento de ofertas.",
        "Escolher uma função e adaptar o roteiro de trabalho à sua rotina.",
      ],
    },
  ],
  faq: [
    {
      question: "Além do curso, pago mais alguma coisa?",
      answer: "A assinatura do Grok é à parte. Para começar, indicamos o Premium (The X Subscription) por US$ 30 por mês, antes de impostos. A cota semanal é compartilhada entre Grok Bot, Grok e Grok Build. Se precisar de mais, você pode mudar para o Super ou o Ultra.",
      link: { label: "Ver planos e preços oficiais", url: "https://grok.com/pricing" },
    },
    { question: "O curso inclui videoaulas?", answer: "O conteúdo disponível é escrito, com exercícios e simulações. As videoaulas estão em preparação." },
    { question: "Preciso saber programar?", answer: "Não. Você orienta os bots por texto ou áudio. A Rosa também mostra quando vale usar o Grok Build para criar uma página ou um aplicativo." },
    { question: "Preciso assinar a Comunidade Apogee?", answer: "Não. O pagamento único libera os três módulos do Capítulo 2 e mantém os recursos gratuitos da comunidade. As outras áreas pagas exigem assinatura." },
    { question: "Como vou acessar as aulas?", answer: "Abra o link que enviaremos após o pagamento. Entre ou crie uma conta gratuita com o e-mail da compra e confirme esse endereço. Selecione “Começar curso”. Para voltar, abra “Meu curso” na página inicial da comunidade." },
  ],
  offer: {
    announcedPriceInCents: AI_TEAM_PRICE_CENTS,
    interestTitle: "Inscrições fechadas",
    interestText: "Pagamento único pelo curso. Para receber o aviso de abertura, envie o e-mail que preparamos para você.",
    includes: ["3 módulos escritos com exercícios e simulações", "Prompt da Apogee para configurar sua equipe", "27 exemplos de agentes em seis áreas"],
  },
};

const products: Product[] = [aiTeam];

export function findProduct(slug: string) {
  return products.find(product => product.slug === slug);
}
