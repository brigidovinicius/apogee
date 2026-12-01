import { afterEach, expect, it, vi } from 'vitest';
import { detectDeadline } from '@/lib/ingestion/detect-deadline';
import { discoveredPageFailureReason, normalizeDiscoveredPage } from '@/lib/ingestion/discovered-page';
import { publicationIssue } from '@/lib/ingestion/publication';
import type { OfficialSource } from '@/lib/ingestion/types';

const title = 'Edital de apoio à pesquisa em Santa Catarina';
const url = 'https://fapesc.sc.gov.br/edital-de-apoio-a-pesquisa/';
const source: OfficialSource = {
  id: 'auto-page-fapesc-fixture', name: 'Editais Fapesc', institutionName: 'Fapesc', institutionAcronym: 'FAPESC',
  sourceType: 'official_reference', baseUrl: url, allowedDomains: ['fapesc.sc.gov.br'], allowedPathPrefixes: ['/edital-de-apoio-a-pesquisa/'],
  listingUrls: [url], extractionMode: 'html', audienceScope: [], geographicScope: [], categories: ['bolsas'], active: true, priority: 0,
};
const route = '<p>Inscrições abertas. Use o formulário de inscrição.</p>';
const submission = 'As propostas devem ser submetidas exclusivamente pelo sistema SIGFAPESC';
const detail = (body: string) => `<main><article><h1>${title}</h1>${body}</article></main>`;
const detached = (body: string) => `<body class="single-post ast-single-post"><div class="ast-single-entry-banner"><h1 class="entry-title">${title}</h1></div><main class="site-main"><article><div class="entry-content">${body}</div></article></main><aside><p>Inscrições até 01/12/2027.</p></aside></body>`;

afterEach(() => vi.useRealTimers());

it.each([detail, detached])('reads an explicit SIGFAPESC closing hour in a single bounded detail', (render) => {
  const page = render(route + `<p>${submission} até às 18h do dia 7 de dezembro de 2026.</p><p>O resultado sai em 20/12/2026.</p>`);
  const candidate = normalizeDiscoveredPage(page, source);
  expect(candidate).toMatchObject({ deadlineAt: '2026-12-07T18:00:00-03:00', deadlinePrecision: 'exact_datetime' });
  expect(candidate?.evidenceJson.deadline_at.excerpt).toContain('7 de dezembro de 2026');
  expect(publicationIssue(candidate!, source, new Date('2026-12-07T21:00:00Z'))).toBeNull();
  expect(publicationIssue(candidate!, source, new Date('2026-12-07T21:00:01Z'))).toBe('invalid_deadline');
  expect(publicationIssue(candidate!, { ...source, active: false }, new Date('2026-12-07T20:00:00Z'))).toBe('invalid_source');
});

it('reads the expired press release without turning it into a current opportunity', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T13:15:00Z'));
  const page = detail(`<p>${submission} até às 18h do dia 27 de fevereiro de 2026.</p><p>A divulgação do resultado está prevista para 23 de abril.</p>`);
  expect(discoveredPageFailureReason(page)).toBe('expired');
});

it('accepts the official alternative phrasing and a numeric Brazilian date', () => {
  expect(detectDeadline('As propostas devem ser submetidas exclusivamente por meio do sistema SigFapesc, até às 18:30 do dia 10/12/2026 (horário de Brasília).'))
    .toEqual({ deadlineAt: '2026-12-10T18:30:00-03:00', precision: 'exact_datetime' });
});

it.each([
  `${submission} até às 18h do dia 7 de dezembro. Resultado em 20/12/2026.`,
  `${submission} até às 18h do dia 7/12/2026 ou 8/12/2026.`,
  `${submission} até às 18h do dia 7/12/2026 (horário de Manaus).`,
  `${submission} até às 25h do dia 7/12/2026.`,
  `${submission} até às 18h do dia 7/12/2026. Inscrições até 08/12/2026.`,
  `${submission}. Publicado em 09/11/2026.`,
  `${submission} até às 18h do dia 7 de dezembro. Inscrições até 08/12/2026.`,
])('keeps an ambiguous or unconfirmed deadline private', (text) => {
  const page = detail(route + `<p>${text}</p>`);
  expect(normalizeDiscoveredPage(page, source)).toBeNull();
  expect(discoveredPageFailureReason(page)).toBe('invalid_deadline');
});

it('rejects an unrecognized listing layout even with a plausible explicit deadline', () => {
  const page = `<main><article><h1>${title}</h1><p>${submission} até às 18h do dia 7/12/2026.</p></article><article><h1>Outra chamada</h1></article></main>`;
  expect(normalizeDiscoveredPage(page, source)).toBeNull();
  expect(discoveredPageFailureReason(page)).toBe('detail_layout_unrecognized');
});
