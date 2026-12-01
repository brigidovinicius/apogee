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
  "8d53fda36836c7b41db3b6c81225f7e42d7f7b01e603094d460cc667ac3ddeb7": {
    title: "Monte dashboards interativos com filtros em Python",
    media: {
      alt: "Painel do Vizro com filtros, um gráfico de dispersão e barras por categoria",
      caption: "Gráficos e filtros em um painel interativo",
      source: "/blob/main/.github/images/basic_dashboard.png",
      demo: "https://huggingface.co/spaces/vizro/demo-first-dashboard",
    },
  },
  "1701a351fbf837076e7acd8b737d77917a5e9ebbe2867b2a3cede4f861721217": {
    title: "Transforme planilhas do Excel em dados para sua IA",
    media: {
      alt: "Planilha de exemplo com tabela de vendas, gráfico de linhas e fluxograma",
      caption: "Planilha com tabela, gráfico e fluxograma",
      source: "/blob/main/docs/assets/demo_sheet.png",
      demo: "https://github.com/harumiWeb/exstruct#example-1-excel-structuring-demo",
    },
  },
  "0252593605e4724034b64dce39864a938d7b79636dc4347771b1ba0f4f836ba8": {
    title: "Crie slides a partir de uma ideia e exporte para PowerPoint",
    media: {
      alt: "Apresentação com páginas em grade, incluindo diagramas e exemplos de programação",
      caption: "Páginas geradas para uma apresentação",
      source: "https://github.com/user-attachments/assets/d58ce3f7-bcec-451d-a3b9-ca3c16223644",
      demo: "https://github.com/Anionex/banana-slides/issues/2",
    },
  },
  "20b6eceace5827af4cf0dc219f547722ec62e3b7df9b9cf25e4a0c200d7c9835": {
    title: "Transforme cliques no navegador em tutoriais ilustrados",
    media: {
      alt: "Publicação da extensão Mimik mostrando a gravação de três passos sobre uma planilha",
      caption: "Registro de etapas durante a navegação",
      source: "https://addons.mozilla.org/en-US/firefox/addon/mimik/",
      demo: "https://github.com/westpoint-io/mimik#-demo",
    },
  },
  "f7899f56f949f1242cedf728199d221520a8e40a75c191261b02b9fa1931c71b": {
    title: "Crie protótipos em HTML e teste as interações no navegador",
    media: {
      alt: "Protótipo oficial de um painel para acompanhar a preparação de uma versão",
      caption: "Painel de acompanhamento feito em HTML",
      source: "https://www.effectivehtml.com/examples/release-readiness/prototype.html",
      demo: "https://www.effectivehtml.com/examples",
    },
  },
  "bc2c9aefe5d588bca3efa37af6cda66cada52c3a1e57309b436c68642a8314de": {
    title: "Gere modelos 3D em código a partir de uma imagem",
    media: {
      alt: "Ilha tropical com cabana, vegetação e água renderizada em Three.js",
      caption: "Ilha tropical da galeria de modelos 3D",
      source: "https://img2threejs.io/#/demo/tropical-island",
      demo: "https://img2threejs.io/",
    },
  },
  "8a389ed04b72c2633dfa4de441ce7576d79a99f7e240ce3e03ba732a8426ff8a": {
    title: "Gere diagramas que sua equipe pode editar no draw.io",
    media: {
      alt: "Diagrama de arquitetura com interfaces, serviços, fila e bancos de dados",
      caption: "Arquitetura de microsserviços gerada por texto",
      source: "/blob/main/assets/microservices-example.png",
      demo: "https://github.com/Agents365-ai/drawio-skill/tree/main/examples/architecture-studio",
    },
  },
  "5d047e0605ef175e1ead275bc60bc5628c79938d8b058baf1244a2da9bdf23f7": {
    title: "Gere faturas e relatórios em PDF com React",
    media: {
      alt: "Fatura de exemplo renderizada pelo pdfcn, com linhas de cobrança e total",
      caption: "Detalhe da fatura gerada em PDF",
      source: "https://www.pdfcn.dev/api/pdf/takumi?name=invoice-classic",
      demo: "https://www.pdfcn.dev/docs/blocks/takumi/invoice-classic",
    },
  },
  "76b28e516101a57d3d94808581db91895464b60491ee34e5a5b0c13b9bf4b49c": {
    title: "Crie uma wiki local que a sua IA pode consultar",
    media: {
      alt: "Editor do OpenKnowledge com o assistente e as notas de um lançamento lado a lado",
      caption: "Editor de notas com assistente de IA",
      source: "/blob/main/assets/hero.webp",
      demo: "https://openknowledge.ai/",
    },
  },
  "7d90bc77f107a7ae02e9edb0db3fe54b589e6829a9b2af919dd217ad542c1828": {
    title: "Grave tela e câmera para demonstrar seu produto",
    media: {
      alt: "Aplicativo Cap com opções de tela, câmera e microfone antes de iniciar a gravação",
      caption: "Seleção de tela e câmera para uma gravação",
      source: "/blob/main/apps/web/public/landing-cover.png",
      demo: "https://cap.so/",
    },
  },
  "a0c8b147eaccf3af5da562197f204d5a923cd02e6a7536feb876ee765759d785": {
    title: "Dite texto nos seus aplicativos com transcrição local",
    media: {
      alt: "Documento de texto preenchido por ditado durante a demonstração do Handy",
      caption: "Ditado preenchendo um documento",
      source: "https://handy.computer/handy-video.mp4",
      demo: "https://handy.computer/",
    },
  },
  "0dfc7e0da91cddeebb12eea4888c1e4a6f1a1a51d9e814208846da11aab9fd36": {
    title: "Transforme um esquema SQL em diagrama de tabelas",
    media: {
      alt: "Arte oficial com duas tabelas de usuários e pedidos ligadas em um diagrama",
      caption: "Relação entre as tabelas de usuários e pedidos",
      source: "https://sqltoerdiagram.com/og.png",
      demo: "https://sqltoerdiagram.com/",
    },
  },
  "6c7207ee078779b8442256d7e3012dfc9fd16f7d4ceaa9e797ac9db82660356b": {
    title: "Monte painéis de vendas ligados ao banco de dados",
    media: {
      alt: "Painel do DataLens com gráficos de vendas e um mapa dos pontos de venda",
      caption: "Painel de exemplo da Yandex Cloud, CC BY 4.0",
      source: "https://github.com/yandex-cloud/docs/blob/master/en/_assets/datalens/quickstart/dashboard-saved.png",
      demo: "https://datalens.yandex/9fms9uae7ip02",
    },
  },
  "4e23e2d3c2772972c93513c2024b24508debbd3780c8d87b88e64db7a294ba23": {
    title: "Publique uma base de dados como site pesquisável",
    media: {
      alt: "Página do Datasette com uma área desenhada no mapa para filtrar registros",
      caption: "Mapa usado para filtrar uma base pública",
      source: "https://github.com/simonw/datasette-screenshots/blob/main/calands-freedraw.png",
      demo: "https://datasette.io/examples",
    },
  },
  "39b12b756a697e6273cfca1f8fcf7ecebe84e15f4e851564573b67a16d9be037": {
    title: "Analise planilhas sem escrever código",
    media: {
      alt: "Fluxo do Orange com blocos ligados a uma tabela, uma árvore de classificação e um gráfico de dispersão",
      caption: "Tabela e gráfico ligados por blocos de análise",
      source: "https://github.com/biolab/orange-patterns-workflows/blob/master/figs/brush-tree.png",
      demo: "https://orangedatamining.com/examples/",
    },
  },
  "5968b1e2c8ddd5f1ff3c803fc671de547dd09bd60fcc8dbebd48f6ad3a6fce0a": {
    title: "Extraia relações e linhas do tempo de documentos",
    media: {
      alt: "Grafo do Hyper-Extract com Nikola Tesla no centro e conexões para pessoas e conceitos",
      caption: "Relações extraídas de uma biografia",
      source: "https://github.com/yifanfeng97/Hyper-Extract/blob/main/docs/assets/en_show.jpg",
      demo: "https://github.com/yifanfeng97/Hyper-Extract/tree/main/examples/en",
    },
  },
  "e43b24a6b6a5b5227cc6fa025637b3b5305891d9002d49c22dacabc4a35487a6": {
    title: "Junte, reorganize e comprima PDFs",
    media: {
      alt: "Interface do Stirling PDF com a área de arquivos e o menu de ferramentas do lado direito",
      caption: "Ferramentas para editar, juntar e reduzir PDFs",
      source: "/blob/main/docs/images/home-light.png",
      demo: "https://docs.stirlingpdf.com/Tools/",
    },
  },
  "0864b532ab001c3699e548c87c0ae69a4ccfc45dde423acb367b111feeb4baae": {
    title: "Crie pixel art, vetores e animações no mesmo editor",
    media: {
      alt: "Tela do PixiEditor com o desenho no centro, seletor de cores e controles de camadas",
      caption: "Editor 2D com ferramentas de pintura e camadas",
      source: "#readme",
      demo: "https://pixieditor.net/",
    },
  },
  "2513188cfe8771add1c4f055ab9d18edfb9e3aa13806afd669c8ac07aa5d0c13": {
    title: "Comprima modelos 3D e compare antes e depois",
    media: {
      alt: "Modelo 3D de uma mesa de mercado antes e depois da compressão, com os tamanhos no topo",
      caption: "Comparação do modelo original com o comprimido",
      source: "/blob/main/docs/screenshot.png",
    },
  },
  "af75f3e271dc92d374e80cf1f95442e6e763bbb6821e98f4c30fbf978b4d50c3": {
    title: "Comprima vídeos para caber no limite de envio",
    media: {
      alt: "Tela do Constrict com o tamanho-alvo e a fila de vídeos a comprimir",
      caption: "Fila de vídeos com tamanho-alvo configurado",
      source: "/blob/main/screenshots/queued.png",
      demo: "https://apps.gnome.org/Constrict/",
    },
  },
  "50bfaf283b4226825f20c8b2e950dd8e4aacde0bcecbc32381093a99bc525ceb": {
    title: "Transforme texto em narração no navegador",
    media: {
      alt: "Demonstração do Kokoro Web com as opções de voz e a forma de onda da narração pronta",
      caption: "Narração gerada a partir de um texto",
      source: "/blob/377c69703033c21101da7639ecd8b878c417cb94/static/demo.gif",
      demo: "https://voice-generator.pages.dev/",
    },
  },
  "4eb6a13caf693c7e375dc1fa3df900656939ebb99879f443f126155b5a1ef178": {
    title: "Faça sua IA lembrar decisões entre sessões de código",
    media: {
      alt: "Explorador do MegaMemory com um grafo de conceitos e os detalhes de um item selecionado",
      caption: "Grafo local com decisões e conceitos do projeto",
      source: "/blob/main/assets/preview.png",
    },
  },
  "ff9dccd5564483f2b3516dd40cf217f4cf0ca6e8d95f2f07db8885a6b982f691": {
    title: "Veja como uma rede neural reconhece imagens",
    media: {
      alt: "Arte do CNN Explainer com um diagrama de transformação de dados entre duas camadas da rede",
      caption: "Da imagem à classificação, camada por camada",
      source: "/blob/master/public/assets/figures/preview.png",
      demo: "https://poloclub.github.io/cnn-explainer/",
    },
  },
  "5e1896af19597ccb1c59a2c9efcec6c9d5259e2f611ec2d7c92e65380ffc93c6": {
    title: "Aprenda RAG criando um assistente de pesquisa",
    media: {
      alt: "Diagrama do curso com as etapas de ingestão, indexação, busca de artigos e geração de respostas",
      caption: "Arquitetura do assistente de pesquisa do curso",
      source: "/blob/main/static/mother_of_ai_project_rag_architecture.gif",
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
