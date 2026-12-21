// Only these editorial categories may leave the browser. Never accept DOM text or link destinations.
export const extraPages: Record<string, string> = {
  "/beneficios": "benefits_public", "/eventos/out-of-office": "out_of_office",
  "/evento-openai/ao-vivo": "event_live", "/membros/trilha": "member_learning",
  "/membros/trilha/implementacao": "member_learning", "/membros/trilha/aprendizagem": "member_learning",
  "/membros/trilha/primeiro-deploy": "member_learning", "/membros/eventos": "member_events",
};

export const zoneNames: Record<string, string> = {
  opening: "Abertura", creation: "Animação da estrela", resources: "Recursos da comunidade",
  integrations: "Integrações com IA", partners: "Apoios", collection: "Coleção", events: "Eventos",
  footer: "Rodapé", guide: "Exemplo da trilha", plans: "Comparação de planos", free: "Conta gratuita",
  annual: "Plano anual", benefits: "Benefícios do plano", team: "Equipe", demo: "Demonstração",
  about: "Sobre", contents: "Conteúdo", faq: "Dúvidas frequentes", offer: "Preço e oferta",
  registration: "Inscrição", workshop: "Workshop presencial", schedule: "Programação",
  instructions: "Como participar", highlight: "Destaque", waitlist: "Lista de espera",
  experience: "Experiência", trail: "Jornada", manifesto: "Manifesto", hosts: "Organização",
  photos: "Galeria", body: "Conteúdo da página",
};
export const actionNames: Record<string, string> = {
  home_join: "Criar conta · ver planos", home_signup: "Criar conta grátis", home_member: "Minha comunidade",
  star: "Ativar a estrela", toolbox: "Caixa de Ferramentas", track: "Trilha de Implementação",
  radar: "Abrir Radar", perks: "Explorar benefícios", hackathons: "Explorar hackathons",
  sample: "Ver exemplo da trilha", connect: "Conectar IA", copy_prompt: "Copiar instruções",
  collection: "Conhecer a coleção", item: "Ver peça", codex: "Conhecer Codex Community", ooo: "Ver Out of Office",
  top_free: "Começar pela abertura", top_annual: "Ver plano anual na abertura", test: "Ver teste completo",
  guide_plan: "Continuar após o exemplo", free_plan: "Escolher acesso gratuito",
  choose_annual: "Escolher plano anual", pay: "Continuar para pagamento",
  buy: "Comprar o curso", included: "Acessar como assinante", contents: "Ver conteúdo",
  faq_delivery: "O que está incluído", faq_cost: "Custos extras", faq_video: "Videoaulas",
  faq_coding: "Programação", faq_membership: "Assinatura", faq_access: "Acesso após a compra",
  interest: "Pedir aviso da loja", waitlist: "Enviar cadastro da loja", online: "Escolher gravação",
  workshop: "Lista presencial", register: "Cadastrar e assistir", watch: "Assistir à gravação",
  tickets: "Abrir inscrição externa", schedule: "Ver programação", apply: "Iniciar inscrição",
  form: "Abrir formulário", save: "Salvar oportunidade", official: "Abrir fonte oficial",
  calendar: "Conectar agenda", alert: "Pedir aviso", series: "Acompanhar próximas edições",
  plans: "Consultar planos", join: "Criar conta", login: "Entrar", community: "Conhecer a comunidade",
  member: "Acessar área de membros", course: "Ver oferta do curso", main: "Outras ações principais",
  secondary: "Outras ações secundárias", checkout: "Outros botões de compra",
};

const shared = ["plans", "join", "login", "community", "member", "course", "main", "secondary", "checkout"];
const radar = ["save", "official", "calendar", "alert", "series", "pay"];
function surface(label: string, zones: string[] = ["body"], actions: string[] = []) {
  return { label, zones, actions: [...actions, ...shared] };
}
export const surfaces: Record<string, ReturnType<typeof surface>> = {
  home: surface("Página inicial", ["opening","creation","resources","integrations","partners","collection","events","footer"],
    ["home_join","home_signup","home_member","star","toolbox","track","radar","perks","hackathons","sample","connect","copy_prompt","collection","item","codex","ooo"]),
  annual_offer: surface("Comunidade · oferta", ["opening","resources","guide","plans","free","annual","events","partners","footer"],
    ["plans","top_free","top_annual","toolbox","track","radar","perks","test","guide_plan","free_plan","choose_annual","pay","codex"]),
  annual_summary: surface("Resumo da assinatura", ["annual","benefits"], ["pay"]),
  grok_offer: surface("Grok Bot · oferta", ["opening","team","demo","about","contents","faq","offer","footer"],
    ["buy","included","contents","faq_delivery","faq_cost","faq_video","faq_coding","faq_membership","faq_access"]),
  store: surface("Loja", ["opening","highlight","collection","waitlist","footer"], ["collection","interest","waitlist"]),
  event_page: surface("Codex Community", ["opening","registration","workshop","contents","events","faq","footer"],
    ["online","workshop","register","watch","tickets"]),
  event_live: surface("Gravação do workshop", ["body"], ["watch"]),
  out_of_office: surface("Out of Office", ["opening","registration","about","schedule","instructions","footer"], ["tickets","schedule"]),
  makeitfly: surface("Make It Fly", ["opening","experience","trail","schedule","manifesto","hosts","registration","photos","footer"], ["apply"]),
  makeitfly_application: surface("Inscrição Make It Fly", ["body"], ["form"]),
  radar_list: surface("Radar · catálogo", ["body"], radar), radar_detail: surface("Radar · detalhes", ["body"], radar),
  radar_saved: surface("Radar · membros", ["body"], radar), radar_calendar: surface("Radar · agenda", ["body"], radar),
  radar_access: surface("Radar · acesso", ["body"], radar), competitions: surface("Competições", ["body"], radar),
  calendars: surface("Calendários"), calendar_detail: surface("Calendário público", ["body"], radar),
  collections: surface("Coleções"), collection_detail: surface("Detalhes de coleção"),
  blog_list: surface("Blog"), blog_article: surface("Artigos e guias", ["body"], ["radar"]),
  gallery: surface("Galeria"), community: surface("Área de membros"), benefits_public: surface("Benefícios públicos"),
  member_benefits: surface("Benefícios"), member_learning: surface("Trilhas"), member_toolbox: surface("Caixa de Ferramentas"),
  member_events: surface("Eventos de membros"),
};
export const ctaEvents = {
  reading_start: "Leitura iniciada", reading_action: "Leitura com ação", last_quiet: "Última seção sem clique", zone_view: "Seção visível", zone_pause: "Seção por 5 s",
  last_zone: "Última seção", cta_view: "Botão visível", cta_click: "Botão acionado",
};
export type CtaEvent = keyof typeof ctaEvents;
export function validCta(page: string, event: string, target: string) {
  if (!Object.hasOwn(surfaces, page) || !Object.hasOwn(ctaEvents, event)) return false;
  if (event === "reading_start" || event === "reading_action") return target === "view";
  return (event.startsWith("cta_") ? surfaces[page].actions : surfaces[page].zones).includes(target);
}

export type Reading = {
  grant: string; view: string; revision: number; page: string; seconds: number; depth: number;
  path: string[]; pauses: string[]; impressions: string[]; clicks: string[];
};
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export function validReading(value: unknown): value is Reading {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const r = value as Reading;
  if (Object.keys(r).length !== 10 || typeof r.page !== "string" || !Object.hasOwn(surfaces, r.page) ||
    typeof r.grant !== "string" || !uuid.test(r.grant) || typeof r.view !== "string" || !uuid.test(r.view) ||
    !Number.isInteger(r.revision) || r.revision < 1 || r.revision > 10000 ||
    !Number.isInteger(r.seconds) || r.seconds < 0 || r.seconds > 7200 ||
    !Number.isInteger(r.depth) || r.depth < 0 || r.depth > 100) return false;
  const allowed = (list: string[], keys: string[], repeat = false) => Array.isArray(list) && list.length <= 40 &&
    list.every(k => keys.includes(k)) && (repeat || new Set(list).size === list.length);
  const { zones, actions } = surfaces[r.page];
  return allowed(r.path, zones, true) && allowed(r.pauses, zones) && allowed(r.impressions, actions) &&
    allowed(r.clicks, r.impressions) && (r.path.length > 0 || r.impressions.length > 0);
}
