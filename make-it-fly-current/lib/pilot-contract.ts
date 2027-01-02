import { grokSignals } from "./grok-campaign";
import { otherAction } from "./journey-actions";
import { GROK_OFFER_PATH } from "./behavior-contract";

export type PilotDevice = "mobile" | "desktop";
type Action = [label: string, selector: string, primary?: boolean];
export type PilotSpec = {
  label: string; path: string; legacy: string | null; goal: string;
  sections: Record<string, [label: string, selector: string]>;
  actions: Record<string, Action>;
  signals: Record<string, string>;
  minimal?: boolean;
};

const modules: Record<string, [string,string]> = {
  radar: ["Radar", "/membros/oportunidades"], tools: ["Ferramentas", "/membros/ferramentas"],
  perks: ["Benefícios", "/membros/beneficios"], events: ["Eventos", "/membros/eventos"],
  track: ["Trilha", "/membros/trilha"], course: ["Curso", "/membros/cursos/"],
  calendar: ["Calendário", "/membros/meu-calendario"],
};
function memberActions() {
  const out: Record<string, Action> = {};
  for (const [position, scope] of Object.entries({
    menu: 'nav:is([aria-labelledby="member-resource-nav"],[aria-label="Navegação da área de membros"])',
    card: '#conteudo-membro [data-ap-icon]', shortcut: '#resumo', opening: '#conteudo-membro header',
    footer: "footer",
  })) for (const [key, [label, path]] of Object.entries(modules)) {
    out[position + "." + key] = [label, scope + ' a[href^="' + path + '"]', true];
  }
  return out;
}

export const pilotPages: Record<string, PilotSpec> = {
  P001: {
    label: "Página inicial", path: "/", legacy: "home", goal: "Abrir um recurso",
    sections: {
      opening: ["Abertura", "[aria-labelledby=home-title] > div:first-child"], creation: ["Animação", "[data-creation-journey]"],
      resources: ["Recursos", "#comunidade"], integrations: ["Integrações", "#integracoes-ia"],
      collection: ["Coleção", "#colecao"], events: ["Eventos", "#eventos"], footer: ["Rodapé", "footer"],
    },
    actions: {
      "opening.entry": ["Fazer parte ou acessar", "[aria-labelledby=home-title] a[data-ap-button=primary]"],
      "opening.plans": ["Comparar planos", "[aria-labelledby=home-title] a[data-ap-button=secondary]"],
      "resources.radar": ["Radar", "a[aria-labelledby~=home-benefit-radar]", true],
      "resources.track": ["Trilha", "a[aria-labelledby~=home-benefit-trilha]", true],
      "resources.tools": ["Ferramentas", "a[aria-labelledby~=home-benefit-ferramentas]", true],
      "resources.perks": ["Benefícios", "a[aria-labelledby~=home-benefit-beneficios]", true],
      "resources.events": ["Eventos", "a[aria-labelledby~=home-benefit-experiencias]", true],
      "integrations.connect": ["Conectar", '#integracoes-ia a[href^="/membros/integracoes/mcp"]', true],
      "integrations.copy": ["Copiar instrução", "#integracoes-ia button"],
      "collection.store": ["Loja", '#colecao a[href^="/loja"]'], "events.open": ["Abrir evento", "#eventos a"],
      "menu.entry": ["Entrar", 'header a:is([href^="/membros"],[href="/login"])'],
      "menu.plans": ["Comunidade", 'header a[href^="/comunidade"]'],
      "footer.entry": ["Entrar", 'footer a[href^="/membros"]'],
    }, signals: {},
  },
  P026: {
    label: "Área de membros", path: "/membros", legacy: "community", goal: "Abrir um módulo",
    sections: {
      menu: ["Menu", 'nav[aria-label="Navegação da área de membros"]'], opening: ["Abertura", "#conteudo-membro header"],
      shortcut: ["Atalhos", "#resumo"], card: ["Recursos", "#conteudo-membro ul:has([data-ap-icon])"],
      footer: ["Rodapé", "footer"],
    },
    actions: { ...memberActions(), "opening.verify": ["Confirmar e-mail", '#conteudo-membro a[href="/membros/assinatura"]'] },
    signals: {},
  },
  P048: {
    label: "Caixa de Ferramentas", path: "/membros/ferramentas", legacy: "member_toolbox", goal: "Abrir ou copiar uma ferramenta",
    sections: {
      opening: ["Abertura", "[data-ap-toolbox] nav"], filter: ["Filtros", "[data-ap-toolbox] form[role=search]"],
      github: ["GitHub", "[data-tool-list=github]"], apps: ["Aplicativos", "[data-tool-list=apps]"],
      skills: ["Skills", "[data-tool-list=skills]"], dialog: ["Instruções", "[data-ap-toolbox] dialog[open]"],
    },
    actions: {
      "filter.apply": ["Buscar", '[data-ap-toolbox] form[role=search] button[type=submit]'],
      "filter.clear": ["Limpar filtros", "[data-ap-toolbox] form[role=search] a"],
      "opening.github": ["GitHub", "[data-pilot-tab=github]"], "opening.apps": ["Aplicativos", "[data-pilot-tab=apps]"],
      "opening.skills": ["Skills", "[data-pilot-tab=skills]"],
      "github.open": ["Abrir no GitHub", '[data-tool-list=github] li[data-ap-card] a[target=_blank]:not(figure a)', true],
      "github.preview": ["Ver prévia", "[data-repository-preview] a, [data-repository-preview] video"],
      "github.prompt": ["Ver instruções", "[data-tool-list=github] button[aria-haspopup=dialog]"],
      "github.copy": ["Copiar instruções", "[data-pilot-copy=github]", true],
      "apps.open": ["Abrir aplicativo", "[data-tool-list=apps] a[target=_blank]", true],
      "skills.open": ["Abrir skill", "[data-tool-list=skills] a[target=_blank]", true],
      "skills.prompt": ["Ver instalação", "[data-tool-list=skills] button[aria-haspopup=dialog]"],
      "skills.copy": ["Copiar instruções", "[data-pilot-copy=skills]", true],
      "skills.download": ["Baixar", "[data-tool-list=skills] a[download]"],
      "skills.manual": ["Ver instalação manual", "[data-pilot-manual]"],
    },
    signals: { results: "Lista exibida", empty: "Lista vazia", failed: "Falha ao carregar", locked: "Acesso restrito",
      copied: "Cópia confirmada", manual: "Cópia manual necessária" },
  },
  P010: {
    label: "Oferta anual", path: "/comunidade", legacy: "annual_offer", goal: "Acionar o pagamento direto",
    sections: {
      opening: ["Abertura","#inicio"], guide: ["Exemplo","#trilha"], resources: ["Recursos","#comunidade"],
      plans: ["Planos","#planos"], free: ["Gratuito","#plano-gratuito"], annual: ["Anual","#plano-anual"],
      price: ["Preço","[data-annual-stage=annual_price]"], events: ["Eventos","#participar"], footer: ["Rodapé","footer"],
    },
    actions: {
      "annual.pay": ["Pagar diretamente", '#plano-anual form[data-behavior-action=checkout_start] button[type=submit]', true],
      "opening.photo":["Escolher foto",'button[data-ap-control=thumbnail][aria-controls=community-photos]'],
      "opening.previous":["Foto anterior",'button[aria-controls=community-photos][aria-label="Foto anterior"]'],
      "opening.next":["Próxima foto",'button[aria-controls=community-photos][aria-label="Próxima foto"]'],
      "resources.details":["Ver detalhes do recurso",'button[aria-haspopup=dialog][aria-controls^="preview-"]'],
      "resources.close":["Fechar detalhes",'dialog[id^="preview-"] button[aria-label^="Fechar"]'],
      "free.features":["Alternar detalhes da conta gratuita","#plano-gratuito button[aria-expanded]"],
      "annual.features":["Alternar detalhes da assinatura","#plano-anual button[aria-expanded]"],
      "resources.modules":["Consultar módulos da Equipe IA","#comunidade article summary"],
      "plans.expand":["Abrir detalhes do plano","#planos summary"],
      "annual.summary": ["Continuar ao resumo", '#plano-anual a[href^="/membros/assinatura"]'],
      "annual.access": ["Acessar recursos", '#plano-anual a[href="/membros"]'],
      "opening.plans": ["Ver planos", '#inicio a[href^="#plano"]'],
      "opening.access": ["Acessar conta", '#inicio a[href^="/membros"]'],
      "free.signup": ["Conta gratuita", "#plano-gratuito a"],
      "resources.open": ["Abrir recurso", "#comunidade a"], "guide.open": ["Ver exemplo", "#trilha a"],
      "events.open": ["Abrir evento", "#participar a"], "menu.plans": ["Ver planos", 'header a[href*="#plano"]'],
    }, signals: { cancelled: "Retorno por cancelamento", failed: "Erro informado pela oferta" },
  },
  P027: {
    label: "Resumo da assinatura", path: "/membros/assinatura", legacy: "annual_summary", goal: "Acionar o pagamento no resumo",
    sections: { annual: ["Plano", "[aria-labelledby=annual-plan-title]"], account: ["Conta apta", "[data-annual-stage=account_ready]"],
      benefits: ["Benefícios", "[aria-labelledby=annual-benefits-title]"], help: ["Ajuda", 'nav[aria-label="Ajuda com sua assinatura"]'] },
    actions: {
      "annual.pay": ["Pagar pelo resumo", 'form[data-annual-stage=account_ready] button[type=submit]', true],
      "annual.continue": ["Continuar", '[aria-labelledby=annual-plan-title] a[data-ap-button=primary]'],
      "benefits.plans": ["Rever oferta", '[aria-labelledby=annual-benefits-title] a'],
      "help.access": ["Explorar recursos", 'nav[aria-label="Ajuda com sua assinatura"] a[href="/membros"]'],
    }, signals: { returned: "Retorno exibido", pending: "Aguardando confirmação", cancelled: "Voltou do checkout", failed: "Erro exibido" },
  },
  P024: {
    label: "Oferta do Grok Bot", path: GROK_OFFER_PATH, legacy: "grok_offer", goal: "Acionar a compra avulsa",
    sections: { opening: ["Abertura","[aria-labelledby=product-name]"], team: ["Equipe","#equipe > section:first-child"],
      demo: ["Demonstração","#simular"], about: ["Exemplo da Rosa","#sobre"], contents: ["Módulos","#conteudo"],
      faq: ["Dúvidas","#duvidas"], offer: ["Preço","#oferta"], footer: ["Rodapé","footer"] },
    actions: { "offer.buy": ["Comprar o curso", '#oferta a[data-ap-button=checkout]', true],
      "offer.included": ["Acesso incluído", "[data-grok-subscriber]"], "opening.offer": ["Ver oferta", '[data-grok-intro] a[href="#oferta"]'],
      "demo.start": ["Testar uma conversa", '#equipe a[href="#simular"]'],
      "demo.offer": ["Criar agentes", '#equipe a[href="#oferta"]'], "faq.offer": ["Rever oferta", '#duvidas a[href="#oferta"]'],
      "menu.contents": ["Ver conteúdo", 'header a[href="#conteudo"]'],
      "menu.demo": ["Ver demonstração", 'header a[href="#equipe"]'],
      "menu.faq": ["Ver dúvidas", 'header a[href="#duvidas"]'],
      "demo.agenda":["Encontrar um horário","#equipe button[data-grok-app=agenda]"],
      "demo.facebook":["Preparar uma publicação","#equipe button[data-grok-app=facebook]"],
      "demo.ifood":["Comparar opções de almoço","#equipe button[data-grok-app=ifood]"],
      "demo.uber":["Planejar uma corrida","#equipe button[data-grok-app=uber]"],
      "demo.preview":["Escolher prévia","#equipe button[data-ap-control=preview-card], #equipe > section:first-child button[data-ap-icon-only]"],
      "demo.previous":["Bot anterior",'button[aria-label="Bot anterior"]'],
      "demo.next":["Próximo bot",'button[aria-label="Próximo bot"]'],
      "demo.avatar":["Trocar bot","button[data-ap-control=avatar]"],
      "demo.reference":["Abrir referência",'#duvidas nav a[target=_blank]'],
      "demo.interval":["Testar intervalo entre reuniões","#simular .grok-interval button[data-ap-chip]"],
      "demo.continue":["Continuar demonstração","#simular button.grok-next"],
      "menu.offer":["Ver oferta pelo menu",'header a[href="#oferta"]'],
      "contents.agents": ["Agentes", "[data-grok-open=module_agents] summary"],
      "contents.setup": ["Configuração", "[data-grok-open=module_setup] summary"],
      "contents.examples": ["Exemplos", "[data-grok-open=module_examples] summary"],
      "faq.pricing":["Consultar os planos do Grok",'main a[href="https://grok.com/pricing"]'],
      "faq.delivery": ["Entrega", "[data-grok-open=faq_delivery] summary"],
      "faq.cost": ["Custos", "[data-grok-open=faq_cost] summary"],
      "faq.video": ["Vídeos", "[data-grok-open=faq_video] summary"],
      "faq.coding": ["Programação", "[data-grok-open=faq_coding] summary"],
      "faq.membership": ["Assinatura", "[data-grok-open=faq_membership] summary"],
      "faq.access": ["Acesso", "[data-grok-open=faq_access] summary"],
      "faq.tool": ["Conhecer a ferramenta", "#duvidas details:not([data-grok-open]) summary"],
    }, signals: grokSignals,
  },
  P042: {
    label: "Curso Grok Bot", path: "/membros/cursos/sua-equipe-de-funcionarios-ia", legacy: null, goal: "Abrir a primeira aula",
    sections: { opening: ["Apresentação","#conteudo-membro header"], course: ["Conteúdo","[data-pilot-course]"],
      player: ["Aula","[data-pilot-course] video"], program: ["Programa",'nav[aria-label="Programa do curso"]'] },
    actions: { "player.first": ["Iniciar a primeira aula", "[data-pilot-lesson=first]", true],
      "program.first": ["Abrir a primeira aula", "[data-pilot-select=first]", true],
      "program.next": ["Selecionar outra aula", "[data-pilot-select=other]"],
      "course.start": ["Começar a trilha", "[data-pilot-course] a[data-pilot-start=new]"],
      "course.resume": ["Retomar a trilha", "[data-pilot-course] a[data-pilot-start=resume]"],
      "course.material": ["Materiais", '[data-pilot-course] a:is([download],[href*="caderno="])'],
      "course.bot": ["Abrir assistente", '[data-pilot-course] a[href^="https://x.ai/"]'] },
    signals: { playing: "Reprodução iniciada", unavailable: "Conteúdo indisponível" },
  },
  P036: { label: "Cadastro", path: "/membros/cadastro", legacy: "signup", goal: "Iniciar cadastro", minimal: true,
    sections: {}, actions: {}, signals: { available:"Formulário disponível", start:"Primeira interação", confirmed:"Conta criada por e-mail · servidor", submit:"Envio por e-mail", google:"Saída para Google", error:"Falha exibida" } },
  P043: { label: "Entrada", path: "/membros/entrar", legacy: "login", goal: "Tentar entrar", minimal: true,
    sections: {}, actions: {}, signals: { available:"Formulário disponível", confirmed:"Entrada por e-mail confirmada · servidor", submit:"Envio por e-mail", google:"Saída para Google", error:"Falha exibida" } },
  P045: { label: "Recuperação de acesso", path: "/membros/esqueci-senha", legacy: "password_recovery", goal: "Abertura permitida",
    minimal: true, sections: {}, actions: {}, signals: {} },
};

export const pilotIds = Object.keys(pilotPages);
export function pilotId(pathname: string) {
  const path = pathname.replace(/\/$/, "") || "/";
  return pilotIds.find(id => pilotPages[id].path === path) ?? null;
}
export const destinations: Record<string,string> = {
  radar: "Radar", track: "Trilha", benefits: "Benefícios", events: "Eventos", external: "Destino externo",
  calendar: "Calendário", store: "Loja",
};
export const pilotEvents = {
  view: "Abertura", reading: "Leitura em foco", scrollable: "Página rolável", depth: "Rolagem", focus: "Tempo em foco",
  present: "Seção disponível", section: "Seção vista", pause: "Pausa", last: "Última seção", quiet: "Última sem ação monitorada",
  exposure: "Exposição", click: "Primeiro acionamento por leitura", repeat: "Acionamento repetido", result: "Resposta da agenda", assisted: "Exposição pelo acionamento",
  goal_seen: "Objetivo exposto", goal: "Objetivo acionado", any_click: "Leitura com ação",
  navigation: "Intenção de saída", arrival: "Chegada", signal: "Estado", attempt: "Tentativa de checkout",
};
export type PilotEvent = { page: string; device: PilotDevice; event: keyof typeof pilotEvents; target: string };
export function isPilotEvent(input: unknown): input is PilotEvent {
  return isPilotRecord(input) && input.target !== "confirmed";
}

// Only a trusted email authentication action can produce a confirmation.
export function isPilotRecord(input: unknown): input is PilotEvent {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 4) return false;
  const { page, device, event, target } = input as PilotEvent;
  if (typeof page !== "string" || !Object.hasOwn(pilotPages, page) || typeof target !== "string" ||
      typeof event !== "string" || (device !== "desktop" && device !== "mobile")) return false;
  const spec = pilotPages[page];
  if (event === "view") return target === "page";
  if (event === "signal") return Object.hasOwn(spec.signals, target);
  if (event === "goal" || event === "goal_seen") return page !== "P045" && target === "page";
  if (spec.minimal) return false;
  switch (event) {
    case "reading": case "any_click": case "scrollable": return target === "page";
    case "present": case "section": case "pause": case "last": case "quiet": return Object.hasOwn(spec.sections, target);
    case "exposure": case "assisted": return Object.hasOwn(spec.actions, target);
    case "click": case "repeat": return Object.hasOwn(spec.actions, target) || otherAction(target);
    case "depth": return ["25","50","75","100"].includes(target);
    case "focus": return ["15","30","60"].includes(target);
    case "arrival": return target === "unknown" || (target !== page && Object.hasOwn(pilotPages, target) && !pilotPages[target].minimal);
    case "navigation": return target !== page && (Object.hasOwn(pilotPages, target) || Object.hasOwn(destinations, target));
    case "attempt": return target === "annual.pay" && (page === "P010" || page === "P027");
    default: return false;
  }
}
