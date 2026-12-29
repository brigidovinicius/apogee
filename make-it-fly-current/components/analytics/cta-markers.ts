// Match known UI controls locally, including cards, anchors and checkout forms.
// The first match wins. Repeated cards count once per action category per reading.
type Markers = Record<string, string>;
const zones: Record<string, Markers> = {
  home: {
    opening: "[aria-labelledby=home-title] > div:first-child", creation: "[data-creation-journey]", resources: "#comunidade",
    integrations: "#integracoes-ia", partners: "[data-home-scene=apoios]", collection: "#colecao",
    events: "[data-home-scene=evento]", footer: "[data-home-scene=rodape]",
  },
  annual_offer: {
    opening: "#inicio", guide: "#trilha", resources: "#comunidade", free: "#plano-gratuito",
    annual: "#plano-anual", plans: "#planos", events: "#participar", partners: "[aria-labelledby=apoios-titulo]", footer: "footer",
  },
  annual_summary: { annual: "[aria-labelledby=annual-plan-title]", benefits: "[aria-labelledby=annual-benefits-title]" },
  grok_offer: {
    team: "#equipe > section:first-child", demo: "#equipe > section:last-child",
    opening: "[aria-labelledby=product-name]", about: "#sobre", contents: "#conteudo", faq: "#duvidas", offer: "#oferta", footer: "footer",
  },
  store: {
    waitlist: "#drop-purchase-dialog[open]", opening: "[aria-labelledby=store-title]",
    highlight: "[aria-labelledby=showcase-title]", collection: "#produtos", footer: "footer",
  },
  event_page: {
    registration: "#inscricao", opening: "[aria-labelledby=recording-title]", workshop: "#workshop-florianopolis",
    contents: "#como-funciona", events: "[aria-labelledby=recording-community-title]", faq: "#duvidas", footer: "footer",
  },
  out_of_office: {
    opening: "main header", registration: "#inscricao", about: "[aria-labelledby=sobre]",
    schedule: "#programacao", instructions: "[aria-labelledby=participar]", footer: "footer",
  },
  makeitfly: {
    opening: "#inicio", experience: "#experiencia[data-flight-section]", trail: "#jornada",
    schedule: "#programacao", manifesto: "#manifesto", hosts: "#quem-conduz",
    registration: "#participar", photos: "#galeria-preview", footer: "footer",
  },
};

const actions: Record<string, Markers> = {
  home: {
    home_join: '[aria-labelledby=home-title] a[href="/comunidade#planos"]',
    home_signup: '[aria-labelledby=home-title] a[href^="/membros/cadastro"]',
    home_member: '[aria-labelledby=home-title] a:is([href="/membros"],[href="/comunidade"])', star: "[data-star]",
    toolbox: "[aria-labelledby=home-benefit-ferramentas]", track: "[aria-labelledby=home-benefit-trilha]",
    radar: "[aria-labelledby=home-benefit-radar]", perks: "[aria-labelledby=home-benefit-beneficios]",
    hackathons: '#comunidade a[href="/calendarios/hackathons"]', sample: '#comunidade a[href="/comunidade#trilha"]',
    connect: 'a[href^="/membros/integracoes/mcp"]', copy_prompt: "#integracoes-ia button",
    collection: '#colecao a[href="/loja"]', item: '#colecao a[href^="/loja#"]',
    codex: '[data-home-scene=evento] a[href="/evento-openai"]',
    ooo: '[data-home-scene=evento] a:is([href="/eventos/out-of-office"],[href="/membros/eventos/out-of-office"])',
  },
  annual_offer: {
    top_annual: '#inicio a[href="#plano-anual"]', top_free: '#inicio a[href^="/membros/cadastro"]',
    toolbox: "#ferramentas a", radar: "#radar a", perks: "#perks a", test: "#trilha p a",
    guide_plan: "#trilha a", free_plan: "#plano-gratuito a", choose_annual: "[data-behavior-action=annual_choose]",
    codex: '#participar a[href^="/evento-openai"]',
  },
  grok_offer: {
    buy: "a[data-ap-button=checkout]", included: "[data-grok-subscriber]", contents: 'a[href="#conteudo"]',
    ...Object.fromEntries(["faq_delivery","faq_cost","faq_video","faq_coding","faq_membership","faq_access"]
      .map(key => [key, "[data-grok-open=" + key + "] summary"])),
  },
  event_page: {
    online: "[data-behavior-action=event_online_selected]", workshop: "[data-behavior-action=event_workshop_selected]",
    register: "#inscricao button[type=submit]", watch: '#inscricao a[href^="/evento-openai/ao-vivo"], #workshop-florianopolis a[href^="/evento-openai/ao-vivo"]',
    tickets: "[data-behavior-action=event_luma_opened]",
  },
  event_live: { watch: "main a[target=_blank]" },
  out_of_office: { tickets: "main header a[target=_blank]", schedule: 'main a[href="#programacao"]' },
  makeitfly: { apply: 'a[href^="/makeitfly/participar"]' },
  makeitfly_application: { form: "[data-behavior-action=application_open]" },
  store: { collection: 'a[href="#produtos"]', interest: "[data-behavior-action=store_interest]", waitlist: "#drop-purchase-dialog button[type=submit]" },
};
const common: Markers = {
  pay: "[data-behavior-action=checkout_start] button, button[data-behavior-action=checkout_start]",
  save: "a[data-behavior-action=save], form[data-behavior-action=save] button",
  official: "[data-behavior-action=official_link]", calendar: "[data-behavior-action=google_calendar] button",
  alert: "[data-behavior-action=alert_request] button", series: "[data-behavior-action=series_alert_request] button",
  radar: 'main a[href^="/oportunidades"]',
  plans: '#inicio a[href="#planos"], a[href^="/comunidade#plano"], a[href^="/comunidade?"], a[href^="/membros/assinatura"]',
  join: 'a[href^="/membros/cadastro"]', login: 'a[href^="/membros/entrar"], a[href="/login"]',
  member: 'a[href="/membros"]', community: 'a[href="/comunidade"]', course: 'a[href^="/produtos/"]',
  checkout: "[data-ap-button=checkout]", main: "[data-ap-button=primary]", secondary: "[data-ap-button=secondary]",
};

export function markersFor(page: string, allowed: string[]) {
  const controls = { ...common, ...actions[page] };
  const order = [...new Set([...Object.keys(actions[page] ?? {}), ...Object.keys(common)])];
  return {
    zones: Object.entries(zones[page] ?? { body: "main" }),
    controls: order.filter(key => allowed.includes(key)).map(key => [key, controls[key]] as const),
  };
}
