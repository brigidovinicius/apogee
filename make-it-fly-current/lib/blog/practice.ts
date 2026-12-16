// Match the published version so subsequent editorial changes take precedence.
export const articles = {
  "http": {
    "slug": "get-post-put-e-delete-como-os-metodos-http-expressam-operacoes-61b9a6118cfc238d45f55108",
    "heading": "GET, POST, PUT e DELETE: como os métodos HTTP expressam operações",
    "title": "Métodos HTTP: diferenças entre GET, POST, PUT e DELETE",
    "description": "Entenda o papel de GET, POST, PUT e DELETE em APIs, além do significado de idempotência e dos limites dessas convenções."
  },
  "prompt": {
    "slug": "como-principios-da-norma-tecnica-asd-ste100-sao-adaptados-em-inst-71217a2f5a00e49b28c28831",
    "heading": "Como princípios da norma técnica ASD-STE100 são adaptados em instruções para modelos de inteligência artificial",
    "title": "ASD-STE100 na IA: princípios e adaptação em prompts técnicos",
    "description": "Entenda como o padrão ASD-STE100 da aviação inspira comandos de clareza para modelos de inteligência artificial."
  },
  "precision": {
    "slug": "precisao-e-recall-duas-formas-de-medir-erros-em-classificadores-b3ddbf181750c50f7db7073c",
    "heading": "Precisão e recall: duas formas de medir erros em classificadores",
    "title": "Precisão e recall em modelos de classificação",
    "description": "Entenda o que precisão e recall medem, como diferem e por que o limiar e o desbalanceamento dos dados afetam sua avaliação."
  },
  "regression": {
    "slug": "como-regressao-e-classificacao-geram-previsoes-diferentes-no-apre-1275a768ab20d928a1b562bc",
    "heading": "Como regressão e classificação geram previsões diferentes no aprendizado de máquina",
    "title": "Diferenças entre regressão e classificação no aprendizado de máquina",
    "description": "Entenda como regressão e classificação diferem ao prever números contínuos ou atribuir categorias no aprendizado de máquina supervisionado."
  },
  "build": {
    "slug": "cursor-vira-grok-build",
    "heading": "Cursor vira Grok Build: o que muda no app, no terminal e nas marcas",
    "title": "Grok Build: o que muda com o fim do nome Cursor",
    "description": "O Cursor agora se chama Grok Build. Veja o que muda no aplicativo, no terminal, nas marcas Grok e quando @Cursor vira @Build."
  },
  "classification": {
    "slug": "entenda-as-diferencas-entre-classificacao-binaria-e-multiclasse-n-94aa1472712d76ecc04aed9c",
    "heading": "Entenda as diferenças entre classificação binária e multiclasse no aprendizado de máquina",
    "title": "Classificação binária versus multiclasse: entenda as diferenças",
    "description": "Veja a diferença conceitual e prática entre a classificação binária e a multiclasse no aprendizado de máquina e como modelos binários são adaptados."
  }
} as const;

const revisions = {
  http: {
    title: "GET, POST, PUT e DELETE com exemplos de uma API",
    description: "Entenda a diferença entre PUT e POST usando uma agenda de projetos. Veja o que acontece quando você repete o pedido.",
  },
  precision: {
    title: "Precision e recall em IA | Como calcular com um exemplo",
    description: "Um filtro sugeriu dez bolsas e acertou oito. Calcule a precisão e o recall e descubra quantas oportunidades ficaram de fora.",
  },
  build: {
    title: "Cursor mudou de nome? O que muda com o Grok Build",
    description: "Veja o que mudou no editor e no terminal e como conferir a versão do Grok Build antes de abrir seu projeto.",
  },
};

export function practiceKey(slug: string, heading: string) {
  return (Object.keys(articles) as (keyof typeof articles)[]).find(key => {
    const article = articles[key];
    return slug === article.slug && heading === article.heading;
  });
}

export function practiceMetadata(slug: string, heading: string, title: string, description: string) {
  const key = practiceKey(slug, heading);
  if (key === "http" || key === "precision" || key === "build") {
    const original = articles[key];
    if (title === original.title && description === original.description) return revisions[key];
  }
  return { title, description };
}
