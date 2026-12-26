import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";
let query = "";
const load = opportunityLoader({
  "next/navigation": { useRouter: () => ({ replace() {} }), usePathname: () => "/oportunidades", useSearchParams: () => new URLSearchParams(query) },
  "next/link": { __esModule: true, default: ({ children, ...props }) => React.createElement("a", { ...props, "data-next-link": "" }, children) },
});
const { buildOpportunityPage } = load("lib/opportunities/catalogue.ts");
const { rankOpportunities, DEFAULT_RANKING } = load("lib/opportunities/ranking.ts");
const logic = load("lib/opportunities/types.ts");
const radar = load("lib/opportunities/radar-client.ts");
const { OpportunitiesBoard } = load("components/opportunities/opportunities-board.tsx");
const now = new Date("2026-10-16T15:00:00Z");
const item = (id, patch = {}) => ({ id, title: id, organization: "Universidade", kind: "Programa", level: "Ensino médio",
  categories: ["eventos"], editorialNature: "extracurricular", editorialFocus: "event_or_competition", opportunityStatus: "open",
  deadline: "2026-10-30", deadlineLabel: "Até 30 de outubro", verifiedAt: "2026-10-16", summary: "Inscrições abertas",
  eligibility: "Equipes de estudantes", benefit: "Participação gratuita", officialUrl: "https://example.edu/edital", location: "Gaspar · SC", stateCode: "SC", cityName: "Gaspar", ...patch });
const exam = (id, patch = {}) => item(id, { kind: "Curso", categories: ["formacao"], editorialNature: "formal_admission", editorialFocus: null,
  admissionProcess: { id: "ifsc", title: "IFSC — Ingresso 2027.1" }, ...patch });
const dataset = [exam("Química"), exam("Informática"), exam("Administração", { cityName: "Joinville" }),
  item("Hackathon"), item("Conferência", { categories: ["eventos", "pesquisa"] }),
  item("Curso livre", { kind: "Curso", categories: ["formacao"], editorialNature: "unclassified", editorialFocus: null })];
const page = (query = "", data = dataset) => buildOpportunityPage(data, new URLSearchParams(query), now);

test("highlights rotate across Brazilian days, remain stable within a day and preserve stronger editorial priorities", () => {
  const options = Array.from({ length: 12 }, (_, i) => item(`rotation-${i}`, { organization: `Organizer ${i}` }));
  const first = rankOpportunities(options, logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime());
  assert.deepEqual(rankOpportunities([...options].reverse(), logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime() + 3600000), first);
  const next = rankOpportunities(options, logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime() + 86400000);
  assert.notDeepEqual(first.slice(0, 4).map(i => i.id), next.slice(0, 4).map(i => i.id));
  const prize = item('Confirmed prize', { kind: 'Prêmio', organization: 'Prize organizer' });
  for (const day of [now.getTime(), now.getTime() + 86400000]) {
    assert.equal(rankOpportunities([...options, prize], logic.EMPTY_OPPORTUNITY_FILTERS, day)[0], prize);
  }
});
const html = (catalogue, publicCatalogue = false) => renderToStaticMarkup(React.createElement(OpportunitiesBoard, { opportunities: catalogue.opportunities, catalogue, editorialFeed: true, publicCatalogue })).replace(/<!--.*?-->/g, "");

test("public quick filters retain the selection and counts inside a native disclosure", () => {
  const markup = html(page("categoria=eventos&modalidade=Programa"), true);
  const disclosure = markup.match(/<details[^>]*><summary data-ap-button="secondary">Categorias e tipos[\s\S]*?<\/details>/)?.[0];
  assert.ok(disclosure);
  assert.match(disclosure, /<summary data-ap-button="secondary">Categorias e tipos · Eventos e comunidades · Programa<\/summary>/);
  assert.match(disclosure, /aria-pressed="true"[^>]*>Eventos e comunidades <span>\(2\)<\/span>/);
  assert.match(disclosure, /Empregos remotos para o Brasil/);
  assert.match(markup, /<\/details>.*aria-controls="opportunity-filter-panel"/s);
});

test("Radar leads with area and deadline and reports selections in the collapsed groups", () => {
  const markup = html(page("modalidade=Programa&uf=SC&cidade=Gaspar"), true);
  const panel = markup.split('id="opportunity-filter-panel"')[1].split('id="opportunity-results"')[0];
  const primary = panel.split("<details")[0];
  assert.match(primary, /id="opportunity-area" aria-describedby="opportunity-area-hint"/);
  assert.match(primary, /id="opportunity-deadline"/);
  assert.equal((primary.match(/<select /g) ?? []).length, 2);
  const titles = Array.from(panel.matchAll(/<summary[^>]*>(.*?)<\/summary>/gs),
    ([, label]) => label.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
  assert.deepEqual(titles, ["Modalidade e formação 1 ativo", "Formato e benefícios", "Localização 2 ativos", "Empregos"]);
  assert.match(panel, /Busca em Gaspar · SC/);
  assert.match(panel, /aria-controls="opportunity-results"[^>]*>Ver 2 resultados<\/button>/);
  assert.match(markup, /id="opportunity-results"[^>]*role="region" aria-label="Resultados do Radar"/);
});

test("selected deadline and benefit stay readable outside narrow native selectors", () => {
  const htmlWithFilters = html(page("prazo=30dias&beneficio=premiacao"));
  assert.match(htmlWithFilters, /aria-describedby="opportunity-deadline-hint"/);
  assert.match(htmlWithFilters, /Prazo selecionado · Fim em até 30 dias/);
  assert.match(htmlWithFilters, /Seleção · Com premiação financeira/);
  assert.doesNotMatch(html(page()), /id="opportunity-deadline-hint"/);
});

test("Radar handles one result and an empty catalogue without offering unavailable locations", () => {
  const one = html(page("", [item("Única")]));
  assert.match(one, /Ver 1 resultado<\/button>/);
  assert.match(one, /id="opportunity-city"[^>]*disabled=""[^>]*aria-describedby="opportunity-city-hint"/);
  const empty = html(page("", []));
  assert.match(html(page("busca=xyz123")), /Nenhum resultado\. Remova um filtro ou limpe todos\./);
  assert.match(empty, /Ver resultados<\/button>/);
  assert.doesNotMatch(empty, /id="opportunity-(state|city)"|Modalidade e formação/);
});

test("the Radar names missing dates once and reserves countdowns for confirmed dates", () => {
  const missing = html(page("", [item("Evento sem data")]), true);
  assert.match(missing, /<dt>Data do evento<\/dt><dd>Data não informada<\/dd>/);
  assert.match(missing, /<dt>Inscrições até<\/dt><dd><time dateTime="2026-10-30"/);
  assert.doesNotMatch(missing, /role="timer"|Data de início não informada/);
  const confirmed = html(page("", [item("Evento confirmado", { eventStartsAt: "2026-11-07" })]), true);
  assert.match(confirmed, /role="timer"[^>]*aria-label="Início do evento:/);
});

test("A/C: default, Todas, search, geography and education never opt into vestibular; removing it restores feed", () => {
  for (const params of ["", "categoria=Todas", "busca=Quimica", "uf=SC&cidade=Gaspar", "formacao=Ensino+médio", "modalidade=Curso", "categoria=formacao"]) {
    const result = page(params);
    assert.equal(result.opportunities.some(logic.isEntranceExamOpportunity), false, params);
    assert.doesNotMatch(html(result), /<h3>IFSC/);
  }
  assert.equal(page().total, 3);
  assert.equal(page("categoria=vestibular").total, 1);
  assert.deepEqual(page().opportunities.map(i => i.id), ["Hackathon", "Conferência", "Curso livre"]);
  assert.equal(dataset.length, 6);
});

test("B/D: one process, compact preview, complete source details and counts after SC/Gaspar/course filters", () => {
  const result = page("categoria=vestibular&uf=SC&cidade=Gaspar");
  assert.equal(result.total, 1);
  assert.deepEqual(result.opportunities.map(i => i.id), ["Informática", "Química"]);
  const output = html(result);
  assert.equal((output.match(/<article /g) ?? []).length, 1);
  assert.match(output, /2 opções de curso correspondem/);
  assert.match(output, /Ver cursos/);
  assert.doesNotMatch(output, /Equipes de estudantes/);
  assert.match(output, /<details/);
  assert.equal(page("categoria=vestibular&uf=SC&cidade=Gaspar&busca=quimica").opportunities.length, 1);
  assert.equal(page("categoria=vestibular&uf=SC&cidade=Gaspar").coverage.byCategory.eventos, 2);
});

test("national eligibility preserves null addresses and combines with exam selection", () => {
  const national = exam("Nacional", { nationallyEligible: true, stateCode: null, cityName: null, location: "Brasil", admissionProcess: { id: "national", title: "Processo nacional" } });
  const result = page("categoria=vestibular&uf=SC&cidade=Gaspar", [...dataset, national]);
  assert.equal(result.total, 2);
  assert.equal(result.opportunities.find(i => i.id === "Nacional").location, "Brasil");
  assert.equal(page("uf=SC&cidade=Gaspar", [...dataset, national]).opportunities.some(logic.isEntranceExamOpportunity), false);
});

test("pagination groups before slicing, limits serialized records, clamps pages and never duplicates entries", () => {
  const data = Array.from({ length: 60 }, (_, i) => item(`event-${String(i).padStart(2, "0")}`, { organization: `Organizador ${i % 6}` }));
  const pages = [1, 2, 3].map(i => page(`pagina=${i}`, data));
  assert.deepEqual(pages.map(p => p.opportunities.length), [24, 24, 12]);
  assert.equal(new Set(pages.flatMap(p => p.opportunities.map(i => i.id))).size, 60);
  for (const p of pages) assert.equal(p.total, 60);
  for (const value of ["-1", "NaN", "1.5", "Infinity"]) assert.equal(page(`pagina=${value}`, data).page, 1);
  assert.equal(page("pagina=999", data).page, 3);
  query = "pagina=2&busca=event";
  try {
    const pagination = html(pages[1]).match(/<nav[^>]*aria-label="Páginas do Radar"[^>]*>[\s\S]*?<\/nav>/)?.[0];
    assert.ok(pagination);
    assert.match(pagination, /href="\/oportunidades\?busca=event#mural-title">Página anterior<\/a>/);
    assert.match(pagination, /href="\/oportunidades\?pagina=3&amp;busca=event#mural-title">Próxima página<\/a>/);
    assert.match(pagination, /Página 2 de 3/);
    assert.doesNotMatch(pagination, /data-next-link/);
  } finally {
    query = "";
  }
  const courses = Array.from({ length: 59 }, (_, i) => exam(`curso-${i}`));
  assert.equal(page("categoria=vestibular", courses).total, 1);
});

test("public detail links identify the exact individual or admission card", () => {
  const grouped = ["course-one", "course-two"].map(id => exam(id, {
    admissionProcess: { id: "Ingresso 2027.1", title: "Ingresso IFSC" },
  }));
  query = "localizacao=off&origem=para-voce&cartao=opportunity:stale";
  try {
    const markup = html(page(query, [item("event-one")]), true);
    assert.match(markup, /<article[^>]+id="radar-card-opportunity%3Aevent-one"[^>]+tabindex="-1"[^>]+aria-labelledby="title-radar-card-opportunity%3Aevent-one"/);
    assert.match(markup, /event-one--event-one\?localizacao=off&amp;cartao=opportunity%3Aevent-one/);
    query += "&categoria=vestibular";
    const admissions = html(page(query, grouped), true);
    assert.match(admissions, /<article[^>]+id="radar-card-admission%3AIngresso%202027.1"/);
    for (const id of ["course-one", "course-two"]) {
      assert.ok(admissions.includes(id + "?categoria=vestibular&amp;localizacao=off&amp;cartao=admission%3AIngresso+2027.1"));
    }
    assert.doesNotMatch(markup, /origem=para-voce|opportunity%3Astale/);
  } finally {
    query = "";
  }
});

test("ranking diversifies organizations within nature tiers and cash never promotes formal admissions", () => {
  const events = Array.from({ length: 20 }, (_, i) => item(`event-${i}`, { organization: i < 16 ? "Dominante" : `Organizador ${i}` }));
  const formal = exam("rich", { financials: { benefits: [{ label: "BOLSA", text: "R$ 100.000,00" }], costs: [], notes: [] } });
  const ordered = rankOpportunities([formal, ...events], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime());
  assert.equal(ordered.at(-1).id, "rich");
  assert.ok(new Set(ordered.slice(0, 6).map(i => i.organization)).size >= 4);
  assert.deepEqual(rankOpportunities([...events].reverse(), logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime()).map(i => i.id), ordered.slice(0, -1).map(i => i.id));
  assert.equal(Object.isFrozen(DEFAULT_RANKING), true);
});

test("technology, business and competitions lead the feed, with confirmed prizes first even after diversity penalties", () => {
  const general = item("Encontro de virologia", { deadline: "2026-10-17" });
  const tech = item("DCD Connect", { discovery: { areas: ["tecnologia"], editions: [] } });
  const business = item("Summit de empreendedorismo");
  const hackathon = item("Hackathon de IA", { categories: ["competicoes"] });
  const prize = { benefits: [{ label: "PREMIAÇÃO TOTAL", text: "R$ 5.000 para equipes vencedoras" }], costs: [], notes: [] };
  const awarded = Array.from({ length: 15 }, (_, index) => item(`Hackathon premiado ${index}`, { categories: ["competicoes"], financials: prize }));
  const data = [general, tech, business, hackathon, ...awarded];
  const original = structuredClone(data);
  const ordered = rankOpportunities(data, logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime());
  assert.deepEqual(new Set(ordered.slice(0, 15).map(entry => entry.id)), new Set(awarded.map(entry => entry.id)));
  assert.equal(ordered.at(-1), general);
  assert.deepEqual(data, original);
  for (const category of ["eventos", "competicoes"]) {
    assert.equal(rankOpportunities([hackathon, awarded[0]], { ...logic.EMPTY_OPPORTUNITY_FILTERS, category }, now.getTime())[0], awarded[0]);
  }
});

test("only activity facts establish a preferred theme; university names, prose promises and attendance do not establish prizes", () => {
  const general = item("Encontro de saúde", { organization: "Universidade de Tecnologia e Negócios", benefit: "Talvez tenha premiação de R$ 1 milhão" });
  const tech = item("Encontro de inovação", { organization: "Outro organizador" });
  const ceremony = item("Evento de startups com cerimônia de premiação", { financials: { benefits: [], costs: [], notes: ["Cerimônia Startup Awards; presença não é inscrição em competição."] } });
  const awarded = item("Hackathon", { financials: { benefits: [{ label: "PREMIAÇÃO", text: "Premiação em dinheiro · Valor não divulgado" }], costs: [], notes: [] } });
  assert.equal(rankOpportunities([general, tech], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime())[0], tech);
  assert.equal(rankOpportunities([ceremony, awarded], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime())[0], awarded);
  const admission = exam("Seleção em tecnologia", { financials: awarded.financials });
  assert.equal(rankOpportunities([admission, general], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime())[0], general);
});

test("audited noncash prizes lead without manufacturing money and nearby conferences break ties by event date", () => {
  const noCash = { benefits: [], costs: [], notes: ["Assinaturas de software para a equipe vencedora."] };
  const awarded = item("z-awarded", { kind: "Prêmio", categories: ["competicoes", "eventos"], financials: noCash });
  const conference = item("a-conference", { title: "Summit de tecnologia", organization: "Outro organizador" });
  assert.equal(rankOpportunities([conference, awarded], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime())[0], awarded);
  assert.deepEqual(awarded.financials.benefits, []);
  const first = item("z-first", { title: "Conferência de programação", organization: "A", deadline: null, eventStartsAt: "2026-10-18" });
  const second = item("a-second", { title: "Conferência de tecnologia", organization: "B", deadline: null, eventStartsAt: "2026-10-19" });
  assert.deepEqual(rankOpportunities([second, first], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime(), { ...DEFAULT_RANKING, dailyRotation: 0 }), [first, second]);
  const admission = exam("admission", { kind: "Prêmio" });
  assert.equal(rankOpportunities([admission, conference], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime())[0], conference);
});

test("an announced prize total with unconfirmed nature remains outside financial-benefit labels", () => {
  const amountText = "Inscrição gratuita no lote disponível. A organização anuncia R$ 25 mil em prêmios, além de almoço e jantar. A natureza e divisão dos prêmios dependem das regras; não tratar esse total como dinheiro garantido para cada participante.";
  const financials = radar.financialsFromRadar({ benefitType: "prize", amountText });
  assert.deepEqual(financials.benefits, []);
  assert.ok(financials.notes.some(note => note.includes("25 mil")));
  const confirmed = radar.financialsFromRadar({ benefitType: "prize", amountText: "Premiação em dinheiro de R$ 25.000 para a equipe vencedora." });
  assert.equal(confirmed.benefits[0].label, "PREMIAÇÃO");
});

test("all eleven reviewed event records keep absent awards out of financial labels", () => {
  const batch = JSON.parse(readFileSync(new URL("../../research/tech-business-events-20261101/publication-batch.json", import.meta.url), "utf8"));
  assert.equal(batch.items.length, 11);
  for (const entry of batch.items) assert.deepEqual(radar.financialsFromRadar(entry.opportunity).benefits, [], entry.id);
  for (const amountText of ["Sem prêmio em dinheiro confirmado.", "Não há prêmios financeiros.", "Mentorias restritas; sem prêmio financeiro ao participante confirmado."]) {
    assert.deepEqual(radar.financialsFromRadar({ benefitType: "prize", amountText }).benefits, [], amountText);
  }
});

test("reviewed event stages conform to the existing Radar date contract before publication", () => {
  const { calendarDate } = opportunityLoader({ "./categories": {}, "./validate-url": {} })("../radar-academico/src/lib/ingestion/discovery.ts");
  const batch = JSON.parse(readFileSync(new URL("../../research/tech-business-events-20261101/publication-batch.json", import.meta.url), "utf8"));
  for (const { opportunity } of batch.items) {
    assert.equal(opportunity.deadlineAt, null);
    assert.equal(opportunity.deadlinePrecision, "not_informed");
    for (const edition of opportunity.discovery.editions) for (const stage of edition.stages) {
      for (const key of ["start", "end", "checkedAt"]) assert.equal(calendarDate(stage[key]), stage[key]);
      assert.equal(stage.sourceUrl, opportunity.officialUrl);
    }
  }
});

test("verified technology and business themes fill the feed after prizes without inferring themes from an organizer", () => {
  const summit = item("z-summit", { organization: "A", title: "Convergência Summit", discovery: { areas: ["tecnologia", "negocios"], editions: [] } });
  const technical = item("a-tech", { organization: "B", title: "Evento de tecnologia", discovery: { areas: ["tecnologia"], editions: [] } });
  const prize = item("prize", { organization: "C", kind: "Prêmio", categories: ["competicoes"] });
  assert.deepEqual(rankOpportunities([technical, summit, prize], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime()), [prize, summit, technical]);
  const formal = exam("formal", { discovery: summit.discovery });
  assert.equal(rankOpportunities([formal, technical], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime())[0], technical);
});

test("technology company promotion requires its organizer name and official domain", () => {
  const openAI = item("Workshop para pais", { organization: "OpenAI Academy", officialUrl: "https://academy.openai.com/evento" });
  const programming = item("Workshop de programação");
  const impostor = item("Encontro que cita OpenAI", { organization: "OpenAI Academy", officialUrl: "https://example.com/openai.com" });
  const project = item("Projeto de robótica", { categories: ["pesquisa"], editorialFocus: "extracurricular_project" });
  const genericProject = item("Projeto de extensão", { categories: ["pesquisa"], editorialFocus: "extracurricular_project" });
  const ranking = rankOpportunities([impostor, programming, openAI, project, genericProject], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime());
  assert.deepEqual(ranking.slice(0, 3), [openAI, programming, project]);
  const { technologyEventOrganizer } = load("lib/opportunities/technology-event-organizers.ts");
  assert.equal(technologyEventOrganizer({ ...openAI, officialUrl: "https://openai.com.example.org/evento" }), false);
  assert.equal(technologyEventOrganizer({ ...openAI, organization: "Universidade; patrocínio: OpenAI" }), false);
});

test("local ranking considers city, state and online access without changing explicit filters or sending geography", () => {
  const local = item("Meetup de IA na cidade", { cityName: "Florianópolis", participationFormat: "presencial" });
  const regional = item("Meetup de IA em SC", { cityName: "Joinville", participationFormat: "hibrido" });
  const elsewhere = item("Meetup de IA em São Paulo", { stateCode: "SP", cityName: "São Paulo", participationFormat: "presencial" });
  const online = item("Meetup de IA online", { stateCode: "SP", cityName: "São Paulo", participationFormat: "online" });
  const location = { stateCode: "SC", cityName: "Florianopolis" };
  const candidates = [elsewhere, regional, online, local];
  const ranked = buildOpportunityPage(candidates, new URLSearchParams("categoria=eventos"), now, location);
  assert.deepEqual(ranked.opportunities, [local, regional, online, elsewhere]);
  assert.equal(ranked.total, 4);
  assert.equal(Object.hasOwn(ranked, "location"), false);
  const localizedMarkup = html({ ...ranked, locationRanking: "applied" });
  assert.match(localizedMarkup, /Dados de localização por DB-IP/);
  assert.match(localizedMarkup, /localizacao=off#mural-title/);
  for (const params of ["categoria=eventos&uf=SP&cidade=São Paulo", "categoria=eventos&formato=online", "busca=São Paulo"]) {
    const query = new URLSearchParams(params);
    const result = buildOpportunityPage(candidates, query, now, location);
    assert.deepEqual(result.opportunities, buildOpportunityPage(candidates, query, now).opportunities);
  }
  const stateOnly = buildOpportunityPage(candidates, new URLSearchParams(), now, { stateCode: "SC", cityName: null });
  assert.ok(stateOnly.opportunities.slice(0, 2).every(event => event.stateCode === "SC"));
});

test("nearby event dates break ties without becoming registration deadlines or overriding a requested subject", () => {
  const week = item("Tecnologia nesta semana", { organization: "A", deadline: null, eventStartsAt: "2026-10-20" });
  const month = item("Tecnologia neste mês", { organization: "B", deadline: null, eventStartsAt: "2026-11-10" });
  const later = item("Tecnologia depois", { organization: "C", deadline: null, eventStartsAt: "2027-01-10" });
  assert.deepEqual(rankOpportunities([later, month, week], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime()), [week, month, later]);
  assert.equal(week.deadline, null);
  const biology = item("Biologia", { deadline: "2026-10-17" });
  const preferred = item("Hackathon", { deadline: "2026-10-30" });
  for (const filters of [{ query: "Biologia" }, { area: "biologia" }, { category: "pesquisa" }, { kind: "Programa" }]) {
    assert.equal(rankOpportunities([preferred, biology], { ...logic.EMPTY_OPPORTUNITY_FILTERS, ...filters }, now.getTime())[0], biology);
  }
});

test("homepage snapshots preserve the same editorial leaders as the public and member Radar", () => {
  const { homeOpportunitySnapshot, selectHomeOpportunities } = load("lib/home-opportunities.ts");
  const general = Array.from({ length: 30 }, (_, index) => item(`Congresso de virologia ${index}`, { organization: `Instituição ${index}` }));
  const tech = item("REC'n'Play", { discovery: { areas: ["tecnologia", "negocios"], editions: [] } });
  const awarded = item("Hackathon de IA", { categories: ["competicoes"], financials: { benefits: [{ label: "PREMIAÇÃO", text: "R$ 5.000" }], costs: [], notes: [] } });
  const ordered = rankOpportunities([...general, tech, awarded], logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime());
  const { opportunityCardData } = load("lib/opportunities/card-data.ts");
  const snapshot = homeOpportunitySnapshot(ordered.map(opportunityCardData), now);
  assert.deepEqual(selectHomeOpportunities(snapshot, now).slice(0, 2).map(entry => entry.id), [awarded.id, tech.id]);
  assert.deepEqual(buildOpportunityPage([...general, tech, awarded], new URLSearchParams(), now).opportunities.slice(0, 2).map(entry => entry.id), [awarded.id, tech.id]);
});

test("entrance classification handles real punctuated rules, preserves workshops and negative statements", () => {
  for (const requirementsText of ["Curso; seleção por prova:. Oferta: 40 vagas.", "Ingresso na graduação por vestibular.", "Exige aprovação no vestibular."]) assert.equal(radar.entranceExamFromRadar({ isCourse: true, requirementsText }), true);
  for (const requirementsText of ["Não exige aprovação no vestibular.", "Orientação sobre ingresso por vestibular.", "Workshop para estudantes de mestrado."]) assert.equal(radar.entranceExamFromRadar({ requirementsText }), false);
  assert.equal(radar.normalizePublicText("Seleção por prova:.  Oferta: 40 vagas.."), "Seleção por prova. Oferta: 40 vagas.");
});

test("precision of deadlines and unknown event starts remain distinct without changing countdown", () => {
  assert.equal(page("", [item("today", { deadline: "2026-10-16" }), item("expired", { deadline: "2026-10-15" })]).total, 1);
  assert.equal(logic.isOpportunityOpen(item("exact", { deadlineAt: "2026-10-16T14:59:59Z" }), "2026-10-16", now.getTime()), false);
});

test("combined financial, modality, national and deadline filters use confirmed facts and URL round-trip", () => {
  const data = [item("paid", { participationFormat: "online", nationallyEligible: true, stateCode: null, cityName: null,
    financials: { benefits: [{ label: "PREMIAÇÃO", text: "R$ 2.500,00" }], costs: ["Inscrição gratuita."], notes: [] } }),
    item("unpaid", { explicitlyUnpaid: true }), item("unknown")];
  assert.deepEqual(page("formato=online&abrangencia=nacional&beneficio=premiacao&prazo=30dias", data).opportunities.map(i => i.id), ["paid"]);
  assert.deepEqual(page("beneficio=nao-remunerado", data).opportunities.map(i => i.id), ["unpaid"]);
  assert.deepEqual(page("beneficio=gratuito", data).opportunities.map(i => i.id), ["paid"]);
  assert.equal(page("prazo=7dias", data).total, 0);
  const params = new URLSearchParams("formato=online&abrangencia=nacional&beneficio=premiacao&prazo=30dias");
  const filters = logic.opportunityFiltersFromSearchParams(params);
  assert.equal(logic.countActiveOpportunityFilters(filters), 4);
  assert.deepEqual(logic.opportunityFiltersFromSearchParams(logic.setOpportunityFilterSearchParams(new URLSearchParams(), filters)), filters);
  assert.equal(radar.participationFormatFromRadar({ requirementsText: "Inscrição online pelo site. Comparecer ao câmpus." }), null);
  assert.equal(radar.participationFormatFromRadar({ requirementsText: "Modalidade presencial; dedicação de 48 horas." }), "presencial");
  assert.equal(radar.participationFormatFromRadar({ requirementsText: "Modalidade online. Modalidade presencial." }), null);
});

test("management retains admission course access within formação; injected clock controls exact expiration", () => {
  assert.equal(logic.filterOpportunities(dataset, { ...logic.EMPTY_OPPORTUNITY_FILTERS, category: "formacao" }, "2026-10-16", true, true, now.getTime()).length, 4);
  const exact = item("exact", { deadlineAt: "2026-10-16T15:00:01Z" });
  assert.equal(page("", [exact]).total, 1);
  assert.equal(buildOpportunityPage([exact], new URLSearchParams(), new Date("2026-10-16T15:00:02Z")).total, 0);
});

test("management keeps closed calendar records editable with matching counts and filter options", () => {
  const closed = item("Prova futura", { opportunityStatus: "closed", deadline: null, deadlineUnknown: true,
    categories: ["competicoes"], level: "Pós-graduação", kind: "Programa" });
  const result = item("Resultado futuro", { opportunityStatus: "result_published", deadline: null,
    categories: ["competicoes"], level: "Pós-graduação", kind: "Programa" });
  const data = [closed, result];
  assert.equal(page("", data).total, 0, "public registration feed remains unchanged");
  query = "categoria=competicoes&formacao=Pós-graduação&busca=Prova";
  try {
    const output = renderToStaticMarkup(React.createElement(OpportunitiesBoard, { opportunities: data, management: true })).replace(/<!--.*?-->/g, "");
    assert.match(output, /Prova futura/);
    assert.doesNotMatch(output, /Resultado futuro/);
    assert.match(output, /aria-label="Editar ou excluir · Prova futura"/);
    assert.match(output, /1 oportunidade visível/);
    assert.match(output, /aria-label="Formação: Pós-graduação" aria-pressed="true"/);
    assert.match(output, /Competições e hackathons.*?\(1\)/s);
  } finally { query = ""; }
});


test("bucket ranking matches the exhaustive greedy reference on mixed organizations, categories and scores", () => {
  const data = Array.from({ length: 80 }, (_, i) => item(`candidate-${i}`, { organization: `Organization ${i % 9}`,
    categories: [i % 3 ? "eventos" : "competicoes"], deadline: `2026-10-${String(17 + i % 12).padStart(2, "0")}`,
    financials: { benefits: i % 5 ? [] : [{ label: "BOLSA", text: "Valor confirmado" }], costs: [], notes: [] } }));
  const { opportunityScore } = load("lib/opportunities/ranking.ts");
  const orgs = new Map(), categories = new Map(), pool = [...data], expected = [];
  const score = item => opportunityScore(item, logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime()) - Math.min(40, (orgs.get(item.organization.toLowerCase()) ?? 0) * 4) - Math.min(12, categories.get(logic.primaryOpportunityCategory(item)) ?? 0);
  while (pool.length) {
    pool.sort((a, b) => score(b) - score(a) || a.deadline.localeCompare(b.deadline) || a.id.localeCompare(b.id));
    const best = pool.shift(); expected.push(best.id);
    const org = best.organization.toLowerCase(), category = logic.primaryOpportunityCategory(best);
    orgs.set(org, (orgs.get(org) ?? 0) + 1); categories.set(category, (categories.get(category) ?? 0) + 1);
  }
  assert.deepEqual(rankOpportunities(data, logic.EMPTY_OPPORTUNITY_FILTERS, now.getTime()).map(i => i.id), expected);
});

test("alternância de grade e lista é nomeada e não altera os links do catálogo", () => {
  const markup = html(page("", [item("Oficina")]), true);
  assert.match(markup, /role="group" aria-label="Visualização dos resultados"/);
  assert.match(markup, /aria-label="Exibir em grade"[^>]*aria-pressed="true"/);
  assert.match(markup, /aria-label="Exibir em lista"[^>]*aria-pressed="false"/);
  assert.match(markup, /aria-label="Ver resumo: Oficina"/);
  assert.match(markup, /aria-label="Copiar link de Oficina"/);
  assert.doesNotMatch(html(page("", []), true), /Visualização dos resultados/);
});

test("o título longo é preservado na ficha do catálogo, com organização e datas distintas", () => {
  const name = "Pesquisa em inovação interdisciplinar para iniciativas de estudantes de todo o Brasil";
  const markup = html(page("", [item(name, {id: "pesquisa", eventStartsAt: "2026-11-20"})]), true);
  assert.ok(markup.includes(name));
  assert.match(markup, /Universidade/);
  assert.match(markup, /Inscrições até/);
  assert.match(markup, /Data do evento/);
});
