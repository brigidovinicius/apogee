import { createHash } from "node:crypto";

export type RepositoryMedia = {
  file: string;
  alt: string;
  caption: string;
  source: string;
  demo?: string;
  video?: boolean;
};

type RepositoryEditorial = {
  title: string;
  featured?: boolean;
  media?: RepositoryMedia;
};

// Keys are SHA-256 of the lowercase owner/repository. The catalogue itself
// is loaded from the member store after access is checked.
const editorial: Record<string, Omit<RepositoryEditorial, "media"> & { media?: Omit<RepositoryMedia, "file"> }> = {
  "5d1df711b97215e7ffc2478a4df970faf32219d2d6b2aa9824b6708243415c74": {
    featured: true,
    title: "Crie dashboards interativos com dados de planilhas",
    media: {
      alt: "Painel de vendas do Perspective com gráfico de barras, mapa em árvore e tabela de produtos",
      caption: "Painel de vendas com dados de exemplo",
      source: "https://perspective-dev.github.io/projects/light/superstore-overview.png",
      demo: "https://perspective-dev.github.io/?project=superstore-overview",
    },
  },
  "00e9da643967c0d29152545cd4ff2651fe855265421ada5d1a345dc1f068029f": {
    title: "Resuma planilhas e crie gráficos com IA",
    media: {
      alt: "Planilha do GenOffice com gráfico de receita por região e instruções no painel de IA",
      caption: "Resumo e gráfico gerados em uma planilha",
      source: "/blob/main/docs/assets/readme/sheets-ai.webp",
    },
  },
  "6419f5a33ad651c99352371bebcd4cbfa89d66242aa412af0871c972ecc82971": {
    title: "Crie apresentações com slides interativos",
    media: {
      alt: "Visão em grade das páginas de uma apresentação de exemplo do Bolt Slides",
      caption: "Apresentação de exemplo em grade",
      source: "/blob/main/.github/assets/grid-view.png",
      demo: "https://github.com/stackblitz/bolt-slides/blob/main/.github/assets/demo.gif",
    },
  },
  "c29003d458e05ffd1665cd8c3039c0764bb99ce992fd03c0d52ab7047d232877": {
    title: "Transforme ideias em diagramas interativos",
    media: {
      alt: "Diagrama do Archify com etapas e ramificações de um fluxo de trabalho de IA",
      caption: "Mapa de um fluxo de trabalho com IA",
      source: "/blob/main/docs/assets/archify-demo-reach.png",
      demo: "https://archify.si/gallery",
    },
  },
  "2f88b9b56c9b3af59d9f00e8d2fb1b3819df493d3dc302681e444f91164cd7fb": {
    title: "Corte, legende e reenquadre vídeos com seu agente",
    media: {
      alt: "Tela do FFmpeg Skill que compara o vídeo de origem com o reenquadramento vertical",
      caption: "Original e corte vertical lado a lado",
      source: "/blob/main/site/media/review_en.png",
      demo: "https://kajisho5.github.io/ffmpeg-skill/#showcase",
    },
  },
  "d3eb5fe71cd05d633b9ca35e06da1262e65d4abc7ab28470726926b8f160c2c1": {
    title: "Monte vídeos de lançamento com cenas animadas",
    media: {
      alt: "Seis quadros de exemplo com cenas animadas de interfaces e produtos",
      caption: "Cenas da galeria para vídeos de produto",
      source: "/blob/main/assets/readme/cover.webp",
      demo: "https://vincentwei1021.github.io/video-shotcraft/",
    },
  },
  "cc739a23c3f55f6a9fe5f3d9ced84ad29ffa0fbdf96bad30c5444ceec7a66d4a": {
    title: "Converta documentos em texto e revise as mudanças",
    media: {
      alt: "Tela do MDFlux com linhas removidas e adicionadas depois da limpeza do documento",
      caption: "Comparação do texto antes e depois da limpeza",
      source: "/blob/main/docs/media/screenshot-changes.png",
    },
  },
  "06bbe4693ee1cd742cb04e6980303ccd6690c40cfd4ed69237c3b6eb374a0005": {
    title: "Edite, comprima e legende vídeos no navegador",
    media: {
      alt: "Interface do ffmpeg-webCLI com recursos de edição de áudio e vídeo",
      caption: "Ferramentas de edição no navegador",
      source: "/blob/main/demos/features.png",
      demo: "https://ffmpeg.webcli.app/",
    },
  },
  "6b247360c3068a7b40623bccfedfe376ec6db1b60cad883b1c7d2f4d619eeb37": {
    title: "Desenhe telas e gere um prompt para programar o app",
    media: {
      alt: "Tela do M3E Canvas com o protótipo de um aplicativo de receitas",
      caption: "Protótipo de um aplicativo de receitas",
      source: "/blob/main/docs/readme/demo.mp4",
      demo: "https://lnkiai.github.io/m3e-canvas/",
      video: true,
    },
  },
  "7b885e187fd27497e2f04c594838ba21ca9c9e4a8a9fa1a2a94d55d5cd2f99b6": { title: "Faça perguntas aos seus documentos" },
  "658041d9da6acb1a573f6a1f47de6e5fa30fbe236d2650ea38bcbd4a1ad876f0": { title: "Rode modelos de IA no seu computador" },
  "c165fbec9f74a7faffea4bfae6499a464c7ba7c7591da98c306e73c8d7ca83ac": {
    title: "Organize ideias em um quadro visual compartilhável",
    media: {
      alt: "Quadro branco do Excalidraw com desenhos, diagramas e anotações",
      caption: "Exemplos de uso do quadro visual",
      source: "/blob/master/.github/assets/banner-light.png",
      demo: "https://excalidraw.com/",
    },
  },
  "7c98734917b8f8c8568b38461756102083878454165627b492062a508715178e": { title: "Aprenda a construir seu primeiro agente de IA" },
  "2208c416db91e3903d514ed4086daf510242a4a681efcb1a4fff7d4ff854cb2c": { title: "Prepare PDFs, documentos e slides para sua IA" },
  "2b67d6e6165529b4df2b71a8a966928aa692a9cc6c95302883b507e9e4612a60": {
    title: "Conecte formulários, planilhas e ações de IA",
    media: {
      alt: "Fluxo do Activepieces que recebe uma atualização de um feed, passa pelo ChatGPT e prepara um post",
      caption: "Exemplo de automação em três etapas",
      source: "/blob/main/docs/resources/templates.gif",
    },
  },
  "73739f84b201a9bd2e9335375283107261a70f28bfd42295af975885204a190a": {
    title: "Extraia tabelas, texto e estrutura de PDFs",
    media: {
      alt: "Ilustração oficial do Docling com documentos de entrada e formatos de exportação",
      caption: "Formatos de entrada e saída do Docling",
      source: "/blob/main/docs/assets/docling_processing.png",
    },
  },
  "93f7571643a4f851221f22d4ade97764257279f62a47c9dbf9ca85cfc305d80f": {
    title: "Encontre texto em documentos digitalizados",
    media: {
      alt: "Arquivo do Paperless-ngx com documentos digitalizados organizados em uma grade",
      caption: "Arquivo pesquisável de documentos digitalizados",
      source: "/blob/main/docs/assets/screenshots/documents-smallcards.png",
    },
  },
  "53c16fc7c5624952c766f1d9aaa8a0e8f2996a091e80401068cead8dfae0378d": {
    title: "Crie fluxos reutilizáveis para gerar imagens",
    media: {
      alt: "Editor do ComfyUI com os nós conectados da geração de uma imagem",
      caption: "Fluxo visual de geração de imagem",
      source: "#readme",
    },
  },
  "16c22c4bf0cb44374309fcbb7544221e632fb01be7708632fbe2c9abad15cef3": { title: "Gere imagens e edite regiões específicas" },
  "16ca0aba58ecaeda9ffed6fdfbb557c1a0841c2eadfa62f8ddc29f21ad7b3df3": { title: "Remova o fundo de imagens em lote" },
  "3b5915f686e22a92b5982670c2b0f72fb4cfda5b17591e38cf6e59c38d24749c": {
    title: "Desenhe protótipos e compartilhe componentes",
    media: {
      alt: "Editor do Penpot com três telas de um aplicativo posicionadas na área de design",
      caption: "Telas de um protótipo no editor do Penpot",
      source: "#readme",
    },
  },
  "cc8c1ebfda39b9293ce961b5809f05107b2c8f6558d8806034f2922ad1a3f185": { title: "Transforme texto em fluxogramas e diagramas" },
  "a6c034bb089e659bc7bd32adc497f80469f6911c69c4e84c54917ecd66d607d6": {
    title: "Programe vídeos que mudam conforme seus dados",
    media: {
      alt: "Remotion Studio com uma composição de vídeo, linha do tempo e editor de código",
      caption: "Composição de vídeo no Remotion Studio",
      source: "#readme",
    },
  },
  "1334cce0fb5cd0fb9f9fc5be295fe92194b976976a78c9119ac92d9c7bee4c8e": { title: "Transcreva áudio em vários idiomas" },
  "0557b5abced1c21070d863e73d379adb95c4f14ee638a54def59775963b78899": { title: "Transcreva gravações no seu computador" },
  "7da69635176c3b46af22ec6ee3a7c258f22b2fb0a1b254365de81ea68fd3c754": {
    title: "Automatize tarefas entre serviços com etapas de IA",
    media: {
      alt: "Editor do n8n com um fluxo de automação formado por etapas conectadas",
      caption: "Fluxo de automação com serviços conectados",
      source: "/blob/master/assets/n8n-screenshot-readme.png",
    },
  },
  "0fac45359c2058b499648b5eb3c303324df11a4e8665b54e7996b6b81aa0b6f0": { title: "Crie assistentes que consultam sua base de conhecimento" },
  "aa408c0f83f345a858beafa746e6dd93c3321c3e37012ec48b8252d85ae85c9c": {
    title: "Use modelos locais em uma interface de chat",
    media: {
      alt: "Conversa no Open WebUI com o painel de receitas que o assistente gerou ao lado",
      caption: "Conversa com um painel de receitas gerado",
      source: "#readme",
    },
  },
  "f67861791956f8ffb3253aced5e9fe046af3eaafaecc89c5dae4aa6cdb4f09ee": {
    title: "Execute modelos GGUF no seu próprio hardware",
    media: {
      alt: "Interface de chat do llama.cpp com um modelo de linguagem rodando localmente",
      caption: "Modelo local aberto na interface de chat",
      source: "#readme",
    },
  },
  "e8ced333fdedd0c7d9935fdc7b537174ad9e7f9a3f96d1047df5676ed81209d0": { title: "Prototipe modelos de IA em um Mac com chip Apple" },
  "8da12cd494460d8ba2e4c714a1d821baf4f480a6ee9d621007f15a1b3a7a3315": {
    title: "Mostre gráficos e formulários nas respostas do seu assistente",
    media: {
      alt: "Resposta de IA renderizada como um painel de previsão do tempo com indicadores e gráfico",
      caption: "Resposta de IA como painel de previsão do tempo",
      source: "/blob/main/assets/demo.gif",
      demo: "https://www.openui.com/demo/openui-vs-json",
    },
  },
};

export function repositoryEditorial(url: string): RepositoryEditorial | undefined {
  const repository = new URL(url).pathname.slice(1).toLowerCase();
  const key = createHash("sha256").update(repository).digest("hex");
  const entry = editorial[key];
  if (!entry) return undefined;
  const { media, ...copy } = entry;
  if (!media) return copy;
  const { source } = media;
  return {
    ...copy,
    media: {
      ...media,
      file: key.slice(0, 16),
      source: source.startsWith("https://") ? source : `${url}${source}`,
    },
  };
}
