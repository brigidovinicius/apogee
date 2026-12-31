import type { GROK_MODULES, GROK_QUESTIONS } from "@/lib/behavior-contract";

export type ProductTitle = { text: string; emphasis?: string };

type SampleStep = { title: string; text: string; example: string };

export type Product = {
  slug: string;
  title: ProductTitle;
  headline?: ProductTitle;
  category?: string;
  subject: string;
  theme?: "bot";
  demo?: {
    team: {
      name: string;
      greeting: string;
      request: string;
      reply: string;
      nextLabel?: string;
      summary?: string;
    }[];
  };
  cover?: string;
  description: string;
  action: string;
  checkoutLabel?: string;
  facts: {
    icon: "layers" | "level" | "monitor" | "payment" | "book" | "clock" | "text";
    label: string;
    value: string;
  }[];
  about: {
    label: string;
    title: ProductTitle;
    text: string;
    story?: {
      caption: string;
      portrait: { src: string; alt: string };
      travel: { src: string; alt: string };
      confirmation: { src: string; alt: string };
    };
    illustration?: string;
    alt?: string;
  };
  sample?: {
    title: string;
    steps: [SampleStep, ...SampleStep[]];
  };
  references?: { label: string; url: `https://${string}` }[];
  contentsTitle: ProductTitle;
  contents: { insight?: typeof GROK_MODULES[number]; title: string; items: string[] }[];
  faq: { insight?: typeof GROK_QUESTIONS[number]; question: string; answer: string; link?: { label: string; url: `https://${string}` } }[];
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
  headline: { text: "Sua equipe de", emphasis: "funcionários de IA" },
  subject: "Grok Bot",
  theme: "bot",
  description: "Treinamento Grok Bot da Apogee com 3 módulos em texto, 40 práticas e 27 roteiros para criar agentes de IA.",
  action: "Ver o curso e o preço",
  checkoutLabel: "Comprar o curso Grok Bot",
  demo: {
    team: [
      {
        name: "Apps",
        summary: "Escolha um aplicativo para simular uma tarefa da sua rotina.",
        greeting: "Qual é o plano para hoje?",
        request: "Tenho reunião das 9h às 9h30 e apresento uma proposta à Marina às 10h. Quando posso revisar os valores?",
        reply: "Você tem 30 minutos livres, das 9h30 às 10h. Dá para revisar os valores antes da conversa com a Marina.",
        nextLabel: "E se a Marina pedir para mudar?",
      },
      {
        name: "Reuniões",
        summary: "Encontra outro horário e respeita sua pausa entre reuniões.",
        greeting: "Quanto tempo você quer entre as reuniões?",
        request: "A Marina quer antecipar a apresentação das 10h para as 9h. Estou em reunião das 9h às 9h30.",
        reply: "Às 9h você já tem uma reunião.",
        nextLabel: "Ver a resposta para a Marina",
      },
      {
        name: "Mensagens",
        summary: "Prepara a resposta no seu tom e espera sua aprovação.",
        greeting: "Vou deixar a resposta para você revisar.",
        request: "Escreva uma resposta curta e simpática. Não envie.",
        reply: "Oi, Marina! Às 9h já tenho uma reunião com a equipe.",
        nextLabel: "Voltar aos aplicativos",
      },
    ],
  },
  facts: [
    { icon: "layers", label: "Programa", value: "3 módulos" },
    { icon: "book", label: "Exercícios", value: "40 práticas" },
    { icon: "level", label: "Agentes de IA", value: "27 roteiros" },
    { icon: "text", label: "Formato", value: "Texto e simulações" },
  ],
  about: {
    label: "Exemplo de uso",
    title: { text: "O Grok Bot em uma viagem de intercâmbio" },
    text: "Rosa usou o Grok Bot para transformar cinco PDFs em um roteiro de intercâmbio. Em Lisboa, o agente marcou visitas às melhores universidades do mundo com os melhores professores e agendou o Uber.",
    story: {
      caption: "Experiência de Rosa Maria, apresentada no Out of Office da Apogee.",
      confirmation: {
        src: "/images/produtos/confirmacao-visita-tecnico.jpg",
        alt: "Trecho do e-mail que confirma a visita ao Técnico (Alameda) em 5 de novembro, quinta-feira, às 17h.",
      },
      travel: { src: "/images/produtos/rosa-inglaterra.jpg", alt: "Rosa Maria ao lado de uma cabine telefônica na Inglaterra" },
      portrait: { src: "/images/produtos/rosa-intercambio.jpg", alt: "Rosa Maria durante o intercâmbio em Portugal" },
    },
  },
  references: [
    { label: "Grok Bot", url: "https://grok.com/product/bot" },
    { label: "Primeiros passos", url: "https://docs.grok.com/grok-bot/get-started" },
    { label: "Rotinas e gatilhos", url: "https://docs.grok.com/grok-bot/routine-triggers" },
    { label: "Grok Build", url: "https://docs.grok.com/build/overview" },
    { label: "SpaceX Super Intelligence", url: "https://spacexsi.com/" },
  ],
  contentsTitle: { text: "Do primeiro agente", emphasis: "à sua equipe" },
  contents: [
    {
      insight: "module_agents", title: "Instalação",
      items: [
        "Instale o Grok Bot e confira se a sua conta tem acesso à ferramenta.",
        "Abra o assistente da Apogee que vai ajudar você a montar sua equipe.",
      ],
    },
    {
      insight: "module_setup", title: "Configuração",
      items: [
        "Escolha uma tarefa da sua rotina. Diga ao agente, em português, quais informações usar e o que entregar.",
        "Revise as permissões e defina o que depende da sua aprovação, como enviar uma mensagem.",
      ],
    },
    {
      insight: "module_examples", title: "Validação",
      items: [
        "Teste com dados fictícios. Retire uma informação importante e confira se o agente pergunta o que falta.",
        "Salve as instruções e repita o teste com outro exemplo antes de ativar uma rotina.",
      ],
    },
  ],
  faq: [
    { insight: "faq_delivery", question: "A equipe já vem pronta?", answer: "Você monta a sua equipe no curso. São 3 módulos em texto com 9 passos para você configurar e testar seu primeiro agente. Em “Materiais da compra”, há simulações, 40 práticas e 27 exemplos de agentes em seis áreas. Cada exemplo traz um roteiro para copiar, adaptar e testar na sua conta." },
    {
      insight: "faq_cost", question: "Além do curso, pago mais alguma coisa?",
      answer: "Você pode ler os módulos e praticar com as simulações da Apogee sem contratar o Grok. Para usar os agentes no Grok Bot, você precisa de um plano compatível. A assinatura do Grok é paga à parte. Os exemplos com Agenda, Facebook, iFood e Uber são simulações. As conexões dependem dos recursos da sua conta e das permissões que você conceder.",
      link: { label: "Consultar os planos do Grok", url: "https://grok.com/pricing" },
    },
    { insight: "faq_video", question: "O treinamento tem videoaulas?", answer: "O curso é em texto, com simulações interativas. Você pode seguir os passos no seu ritmo e retomar de onde parou. O material também traz links para um tutorial externo em vídeo, opcional." },
    { insight: "faq_coding", question: "Preciso saber programar?", answer: "Não. Você começa com instruções em português, testa com exemplos e ajusta o pedido até obter o resultado que espera." },
    { insight: "faq_membership", question: "Já assino a Comunidade Apogee. Preciso comprar?", answer: "Quem tem assinatura anual ativa da Apogee já pode acessar o capítulo 2 da Trilha de Implementação. Na conta gratuita, a compra avulsa libera apenas esse capítulo e seus materiais." },
    { insight: "faq_access", question: "Como vou acessar o treinamento?", answer: "Após a confirmação do pagamento, abra o link enviado por e-mail. Entre ou crie uma conta gratuita na Apogee com o mesmo endereço da compra. Confirme o e-mail, se necessário, e selecione “Começar curso”. Para retomar, abra “Meu curso” na área de membros." },
  ],
  offer: {
    announcedPriceInCents: AI_TEAM_PRICE_CENTS,
    interestTitle: "Compra indisponível no momento",
    interestText: "Tente novamente mais tarde. Se já pagou, consulte o e-mail da compra ou fale com a Apogee.",
    includes: [
      "3 módulos em texto para instalar, configurar e testar o Grok Bot.",
      "40 práticas, da triagem de mensagens à criação de rotinas.",
      "27 roteiros de agentes para copiar e adaptar. Organize e-mails, prepare reuniões ou planeje uma viagem.",
      "Simulações para treinar sem conectar suas contas. Seu progresso fica salvo.",
    ],
  },
};

const products: Product[] = [aiTeam];

export function findProduct(slug: string) {
  return products.find(product => product.slug === slug);
}
