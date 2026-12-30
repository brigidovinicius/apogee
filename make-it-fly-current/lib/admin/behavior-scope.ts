import { BEHAVIOR_PAGES, BLOG_RADAR_ARTICLES } from "../behavior-contract";
import { actionNames, ctaEvents, surfaces, zoneNames } from "../cta-contract";
import { shiftBehaviorDay, type BehaviorSummaryRow } from "./behavior-insights";
import { grokLabels } from "./grok-insights";

export type BehaviorParams = Record<string, string | string[] | undefined>;
export const devices: Record<string, string> = { all: "Todos", mobile: "Celular", desktop: "Desktop" };
export const periods: Record<string, string> = {
  "7": "7 dias com hoje", "30": "30 dias com hoje", "7c": "7 dias completos",
  "30c": "30 dias completos", intervalo: "Datas personalizadas",
};
const basic: Record<string, string> = {
  login: "Entrada", signup: "Cadastro", password_recovery: "Recuperação de acesso",
  terms: "Termos", privacy: "Privacidade",
};
export const pages: Record<string, string> = Object.fromEntries(
  [...new Set([...BEHAVIOR_PAGES, ...Object.keys(surfaces)])]
    .map(key => [key, surfaces[key]?.label ?? basic[key] ?? key])
    .sort((a, b) => a[1].localeCompare(b[1], "pt-BR")),
);

export const groups: Record<string, string> = {
  radar_detail: "Fichas públicas e internas, Para você e Preferências",
  radar_calendar: "Agenda e confirmação de salvamento",
  blog_article: "Artigos públicos e guias",
  member_learning: "Escolha da trilha, aprendizagem, implementação e primeiro deploy",
  collections: "Coleções próprias e acompanhadas",
  login: "Entrada e atalho de login",
  calendar_detail: "Todos os calendários públicos",
  collection_detail: "Todas as fichas de coleção",
};
export const events: Record<string, string> = {
  ...ctaEvents, grok_view: "Exibição na oferta", grok_click: "Interação na oferta",
  grok_static: "Clique fora de controles", page_view: "Visualização", navigation: "Navegação para",
  scroll_depth: "Rolagem (%)", engaged_time: "Tempo em foco", section_view: "Seção", action: "Ação registrada",
  filter_apply: "Uso dos filtros", form_progress: "Etapa do formulário", blog_radar_view: "Leitura medida",
  blog_radar_click: "Leitura com clique no Radar", drop_signup_completed: "Cadastro na lista de espera",
};
const blogLabels = Object.fromEntries(BLOG_RADAR_ARTICLES.map(article => [article.key, article.label]));
export const targets: Record<string, string> = {
  save_confirmed: "Salvamento confirmado", signup_started: "Cadastro iniciado",
  signup_confirmed: "Criação de conta registrada", guide_sample: "Exemplo da trilha",
  plans_view: "Comparação de planos", waitlist: "Lista de espera",
  event_online_selected: "Escolher online",
  event_workshop_selected: "Escolher lista presencial",
  event_luma_opened: "Abrir lista no Luma",
  annual_price: "Preço anual visto",
  annual_choose: "Plano anual escolhido",
  account_ready: "Conta apta para pagar",
  confirmed_return: "Confirmação exibida",
  view: "Página",
  save: "Salvar",
  remove_saved: "Remover dos salvos",
  alert_request: "Solicitar aviso",
  series_alert_request: "Acompanhar edições",
  checkout_start: "Iniciar checkout",
  google_calendar: "Conectar Google Agenda",
  official_link: "Abrir fonte oficial",
  store_interest: "Interesse em produto",
  application_start: "Abrir inscrição",
  application_open: "Abrir formulário externo",
  applied: "Aplicar",
  cleared: "Limpar",
  started: "Primeira interação",
  step_1: "Etapa 1 concluída",
  step_2: "Etapa 2 concluída",
  step_3: "Etapa 3 concluída",
  validation_error: "Erro de validação",
  submit_started: "Envio iniciado",
  submit_succeeded: "Envio confirmado",
  submit_failed: "Envio sem confirmação",
};

export function targetLabel({ event, target }: BehaviorSummaryRow) {
  const labels = event.startsWith("cta_") ? actionNames
    : Object.hasOwn(ctaEvents, event) ? zoneNames
    : event === "navigation" ? pages
    : event.startsWith("grok_") ? grokLabels
    : event.startsWith("blog_radar_") ? blogLabels : targets;
  return Object.hasOwn(labels, target) ? labels[target] : target === "view" ? "Página" : target;
}

export function parseBehaviorParams(input: BehaviorParams) {
  const { pagina = "all", dispositivo = "all", inicio, fim, evento = "all", busca = "", bloco = "1" } = input;
  const dias = input.dias ?? (inicio || fim ? "intervalo" : "30");
  if (typeof pagina !== "string" || (pagina !== "all" && !Object.hasOwn(pages, pagina)) ||
      typeof dispositivo !== "string" || !Object.hasOwn(devices, dispositivo) ||
      typeof dias !== "string" || !Object.hasOwn(periods, dias) ||
      typeof evento !== "string" || (evento !== "all" && !Object.hasOwn(events, evento)) ||
      typeof busca !== "string" || busca.length > 80 || typeof bloco !== "string" || !/^[1-9]\d{0,5}$/.test(bloco)) return null;
  if (dias === "intervalo" && (typeof inicio !== "string" || typeof fim !== "string")) return null;
  return {
    pagina, dispositivo, dias, evento, busca: busca.trim(), bloco: Number(bloco),
    inicio: dias === "intervalo" ? String(inicio) : "", fim: dias === "intervalo" ? String(fim) : "",
  };
}
export type Selection = NonNullable<ReturnType<typeof parseBehaviorParams>>;

export function reportRange(today: string, filter: Selection) {
  const custom = filter.dias === "intervalo";
  const end = custom ? filter.fim : shiftBehaviorDay(today, filter.dias.endsWith("c") ? -1 : 0);
  const start = custom ? filter.inicio : shiftBehaviorDay(end, filter.dias.startsWith("7") ? -6 : -29);
  if (custom) {
    try { shiftBehaviorDay(start, 0); shiftBehaviorDay(end, 0); } catch { return null; }
    if (start > end || end >= today || start < shiftBehaviorDay(today, -89)) return null;
  }
  const days = 1 + (Date.parse(end) - Date.parse(start)) / 86400000;
  return { start, end, days, partial: end === today };
}
export type DateRange = NonNullable<ReturnType<typeof reportRange>>;

export function reportQuery(filter: Selection) {
  const { pagina, dispositivo, dias, inicio, fim, evento, busca, bloco } = filter;
  const query = new URLSearchParams({ pagina, dias, dispositivo });
  if (dias === "intervalo") { query.set("inicio", inicio); query.set("fim", fim); }
  if (evento !== "all") query.set("evento", evento);
  if (busca) query.set("busca", busca);
  if (bloco > 1) query.set("bloco", String(bloco));
  return query.toString();
}

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const blockSize = 50;
export function eventTable(rows: BehaviorSummaryRow[], filter: Selection) {
  const words = normalize(filter.busca).split(/\s+/);
  const matches = rows.filter(row => {
    if (filter.evento !== "all" && row.event !== filter.evento) return false;
    if (!filter.busca) return true;
    const text = normalize([row.page, pages[row.page], row.event, events[row.event], targetLabel(row),
      row.target, row.device, devices[row.device]].join(" "));
    return words.every(word => text.includes(word));
  });
  const blocks = Math.max(1, Math.ceil(matches.length / blockSize));
  const block = Math.min(blocks, filter.bloco);
  const offset = (block - 1) * blockSize;
  return { matches, block, blocks, offset, visible: matches.slice(offset, offset + blockSize) };
}
