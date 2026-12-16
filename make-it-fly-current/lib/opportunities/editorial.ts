import { calendarEntries, type CalendarEntry } from "./discovery";
import { calendarEntryDate, filterCalendarEntries, type CalendarFilters } from "./calendar-filters";
import { dateInBrazil, type StudentOpportunity } from "./types";

// Editorial copy is scoped to the verified edition. Never change a catalogue key or canonical URL.
export function opportunityIntro(item: StudentOpportunity) {
  if (item.opportunityStatus !== "open") return;
  if (item.id === "radar-63261671-f9dc-4e7e-8765-48de1311d46a" && item.title === "IA Brasil Fellowship 2027" && item.verificationMethod === "admin") {
    return {
      title: "IA Brasil Fellowship 2027 | Bolsa, perfil e inscrições",
      audience: "Brasileiros de 12 a 25 anos",
      description: "Bolsa de R$ 100 mil por um ano para brasileiros de 12 a 25 anos com perfil técnico. Menores de 18 anos precisam de autorização do responsável." +
        (item.deadlineUnknown && !item.deadline ? " Prazo final a anunciar." : ""),
    };
  }
  if (item.id === "radar-df3252c8-33e8-42cf-a054-a4319d920eb4" && item.deadline === "2027-02-19" && item.title.includes("2026") && item.title.includes("WOA")) {
    return {
      title: "Olimpíada do Oceano 2026 | Desafio WOA até 19/02/2027",
      audience: "Equipes de 5 a 15 estudantes de 9 a 18 anos",
      description: "O envio do material do Desafio WOA foi prorrogado até 19/02/2027. Reúna de 5 a 15 estudantes de 9 a 18 anos e envie a proposta junto com a inscrição.",
    };
  }
  const seleta = (item.id === "radar-a3471bae-2644-4930-8a2a-cbb85d2019b6" && item.deadline === "2027-03-31") ||
    (item.id === "radar-e7b695a0-9cef-4266-9670-80734c33cda7" && item.deadline === "2027-05-12");
  const edition = item.discovery?.editions.find(e => e.name === "Edição 2027.1" && e.stages.some(s => s.id === "registration" && s.start === item.deadline));
  if (seleta && edition && item.deadline) {
    const dates = edition.stages.filter(s => s.id.startsWith("price-")).map(s => s.start.split("-").reverse().join("/"));
    return {
      audience: "Alunos, responsáveis e escolas", title: item.title + " 2027.1",
      description: (dates.length ? "As primeiras faixas de preço individual terminam em " + dates.join(" e ") + ". " : "") +
        "O prazo final é " + item.deadline.split("-").reverse().join("/") + " para a inscrição individual e por escola. As escolas têm um período único.",
    };
  }
}

export function calendarIntro(slug: string, items: StudentOpportunity[] | null, now = Date.now()) {
  if (slug === "olimpiadas-cientificas") {
    const registration = calendarEntries(items?.filter(i => i.discovery?.subtype === "olimpiada") ?? [], now)
      .find(e => e.stage.kind === "registration" && !e.stage.id.startsWith("price-") && e.item.opportunityStatus === "open");
    const year = registration && calendarEntryDate(registration).slice(0, 4);
    const suffix = year && Number(year) <= Number(dateInBrazil(new Date(now)).slice(0, 4)) + 1 ? " " + year : "";
    return {
      title: "Olimpíadas científicas" + suffix + " | Inscrições, provas e resultados",
      description: "Veja quem pode participar, qual é a próxima etapa e quando terminam as inscrições das olimpíadas científicas.",
    };
  }
  if (slug === "eventos") return {
    title: "Calendário de eventos e workshops | Apogee",
    description: "Encontre um encontro por cidade ou formato. Confira a data do evento e o prazo de inscrição separadamente.",
  };
  if (slug === "hackathons") return {
    title: "Hackathons | Inscrições, datas e formato das equipes",
    description: "Encontre um desafio e prepare o protótipo. Confira no regulamento quem pode participar, o tamanho da equipe e o prazo de entrega.",
  };
}

export function nextRegistrations(items: StudentOpportunity[], filters: CalendarFilters, now = Date.now()) {
  const entries = calendarEntries(items, now);
  const unique = new Map<string, CalendarEntry>();
  if (filters.day) return [];
  for (const entry of filterCalendarEntries(entries, filters, dateInBrazil(new Date(now)))) {
    if (entry.stage.kind !== "registration" || entry.item.opportunityStatus !== "open" || unique.has(entry.item.id)) continue;
    unique.set(entry.item.id, entry);
    if (unique.size === 3) break;
  }
  return [...unique.values()];
}
