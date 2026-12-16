import { shiftBehaviorDay, type BehaviorDailyRow } from "./behavior-insights";

export const grokLabels: Record<string, string> = {
  hero: "Abertura", team: "Equipe", demo: "Demonstração", about: "Sobre",
  contents: "Conteúdo", offer: "Preço", faq: "Dúvidas", footer: "Rodapé",
  buy_header: "Topo", buy_hero: "Abertura", buy_card: "Card de preço", buy_any: "Qualquer botão de compra",
  subscriber: "Acesso de assinante", unavailable: "Compra indisponível",
  module_agents: "O que é um agente?", module_setup: "Configuração do Grok Bot", module_examples: "Quais agentes criar?",
  faq_delivery: "O que está incluído", faq_cost: "Custos extras", faq_video: "Videoaulas",
  faq_coding: "Programação", faq_membership: "Assinatura da Apogee", faq_access: "Acesso após a compra",
};

export type GrokDevice = "all" | "mobile" | "desktop";
type Totals = Record<string, number>;
const empty = (): Record<GrokDevice, Totals> => ({ all: {}, mobile: {}, desktop: {} });
export type GrokReport = ReturnType<typeof buildGrokReport>;

// Reduce on the server. The panel receives only the totals for its six views.
export function buildGrokReport(today: string, rows: BehaviorDailyRow[]) {
  const periods = { 7: empty(), 30: empty() };
  const month = shiftBehaviorDay(today, -29);
  const week = shiftBehaviorDay(today, -6);
  for (const { day, page, event, target, device, total } of rows) {
    if (page !== "grok_offer" || day < month || day > today || (device !== "mobile" && device !== "desktop")) continue;
    const key = event + "/" + target;
    for (const period of day < week ? [periods[30]] : [periods[7], periods[30]]) {
      for (const group of [period.all, period[device]]) {
        const count = (group[key] ?? 0) + Number(total);
        if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid aggregate count");
        group[key] = count;
      }
    }
  }
  return periods;
}

export function fraction(count: number, base: number) {
  return base > 0 && count <= base ? count / base : null;
}
