import * as cheerio from 'cheerio';
import { createHash } from 'node:crypto';
import { calendarDate } from './discovery';
import { deadlineIsCurrent } from './publication';
import type { OfficialSource, OpportunityCandidate } from './types';

export const NED_FELLOWSHIP_INDEX = 'https://www.ned.org/fellowships/';
export const NED_NEWS_FEED = 'https://www.ned.org/feed/';
export const NED_FELLOWSHIP_TARGET = 'global-ned-fellowships';
const organizer = 'National Endowment for Democracy';
const programs = new Map([
  [NED_FELLOWSHIP_INDEX + 'hurford-youth-fellows-program/', {
    name: 'Hurford Youth Fellowship', format: 'article', portal: 'https://hurford.nedfellowships.org/',
  }],
  [NED_FELLOWSHIP_INDEX + 'reagan-fascell-democracy-fellows-program/applying-for-a-fellowship/', {
    name: 'Reagan-Fascell Democracy Fellowship', format: 'faq', portal: 'https://www.nedfellowships.org/',
  }],
]);

export function nedFellowshipName(url: string) {
  return programs.get(url)?.name;
}

export function isNedFellowshipAnnouncement(url: string) {
  return /^https:\/\/www\.ned\.org\/ned-opens-applications-for-\d{4}(?:-\d{4})?-democracy-fellowships\/$/.test(url);
}

const clean = (value: string) => value.normalize('NFC').replace(/\s+/gu, ' ').trim();
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];

function dateOnly(value: string) {
  const parts = /^(\w+) (\d{1,2}), (\d{4})$/.exec(value);
  if (!parts) return undefined;
  const month = months.indexOf(parts[1]) + 1;
  if (!month) return undefined;
  try { return calendarDate(`${parts[3]}-${String(month).padStart(2, '0')}-${parts[2].padStart(2, '0')}`); }
  catch { return undefined; }
}

/** The verified fellowship pages use two specific layouts. A news roundup is
 * only a route to these pages, and its dates never enter a programme record. */
export function prepareNedFellowship(html: string, source: OfficialSource, now = new Date()):
  { candidate: OpportunityCandidate } | { reason: string } | undefined {
  const url = source.baseUrl, program = programs.get(url);
  if (!program || !source.id.startsWith('auto-page-') || source.institutionName !== organizer ||
      !source.notes?.startsWith(`radar:discovery-page:v1; target=${NED_FELLOWSHIP_TARGET};`) ||
      !source.notes.endsWith(`; authority=${NED_FELLOWSHIP_INDEX}`)) return undefined;

  const $ = cheerio.load(html);
  $('script,style,noscript,[hidden],[aria-hidden="true"],.heateor_sss_sharing_container').remove();
  const article = program.format === 'article';
  const body = article ? $('main article.page > .entry-content') : $('main .faq-page .faq-list');
  if (body.length !== 1) return { reason: 'detail_layout_unrecognized' };
  const section = (label: string) => body.children('li').filter((_, node) =>
    clean($(node).children('h3').text()) === label).children('.faq-content');
  const paragraphs = (area = body) => area.find('p,li').toArray()
    .filter(node => node.name === 'p' || !$(node).find('p,li').length).map(node => clean($(node).text()));

  const titleEvidence = article
    ? clean($('main article.page > header.entry-header h1').text())
    : clean(body.children('li').children('h3').first().text());
  if (!(article ? /^Hurford Youth Fellows Program$/i : /^About the Reagan-Fascell Democracy Fellowship$/i).test(titleEvidence)) {
    return { reason: 'detail_layout_unrecognized' };
  }

  const text = paragraphs().join('\n');
  const terminal = /\b(?:applications?|fellowship|call) (?:are |is |has been |have been )?(?:closed|cancelled|canceled|suspended|not (?:yet )?open|will open|open on)\b/i.exec(text);
  if (terminal) return { reason: 'status_unconfirmed' };
  if (/\b(?:not eligible|not open to|excluded|excluding|except)\b[^.!?\n]{0,200}\b(?:Brazil|Brazilians?)\b|\b(?:Brazil|Brazilians?)\b[^.!?\n]{0,80}\b(?:not eligible|excluded|may not apply|cannot apply)\b/i.test(text)) {
    return { reason: 'eligibility_br_excluded' };
  }
  if (/\b(?:only|exclusively)\s+(?:open to\s+)?(?:citizens|residents)\b|\b(?:citizens|residents) of [^.!?\n]{1,100}\bonly\b/i.test(text)) {
    return { reason: 'eligibility_br_unconfirmed' };
  }
  const eligibility = article
    ? paragraphs().find(line => /\binvites .{1,90} from around the world to apply for the \d{4} Hurford Youth Fellows Program\b/i.test(line))
    : paragraphs(section('Scholarly Track')).find(line => /\bthe program is intended primarily for practitioners from around the world\b/i.test(line));
  if (!eligibility) return { reason: 'eligibility_br_unconfirmed' };

  const deadlines = (article ? paragraphs() : paragraphs(section('Application Deadlines')))
    .filter(line => article ? /^Applications:/i.test(line) : /^The application deadline for the \d{4}[-–]\d{4} Reagan-Fascell Democracy Fellows Program is /i.test(line));
  const deadlinePattern = article
    ? /^Applications: (\w+ \d{1,2}, \d{4})\.?$/i
    : /^The application deadline for the (\d{4}[-–]\d{4}) Reagan-Fascell Democracy Fellows Program is (\w+ \d{1,2}, \d{4})(?:\.|, with letters of recommendation due by no later than \w+ \d{1,2}, \d{4}\.)?$/i;
  const deadlineMatch = deadlines.length === 1 ? deadlinePattern.exec(deadlines[0]) : null;
  const date = deadlineMatch && dateOnly(deadlineMatch[article ? 1 : 2]);
  const edition = article ? /\bthe (\d{4}) Hurford Youth Fellows Program\b/.exec(eligibility)?.[1] : deadlineMatch?.[1];
  if (!date || !edition) return { reason: 'invalid_deadline' };

  const application = article ? body.find('p').filter((_, node) => /^How to Apply:/i.test(clean($(node).text()))) : section('How to Apply');
  const applicationLinks = application.find('a[href]').toArray().filter(node =>
    /^(?:Online Application System|our online portal)$/i.test(clean($(node).text())) &&
    !/\bnofollow\b/i.test($(node).attr('rel') ?? ''));
  if (applicationLinks.length !== 1 || $(applicationLinks[0]).attr('href') !== program.portal) {
    return { reason: 'application_route_unconfirmed' };
  }
  const funding = (article ? paragraphs() : paragraphs(section('Program Details')))
    .find(line => /^Financial Support:/i.test(line));
  const requirements = article ? paragraphs().find(line => /^Eligibility:/i.test(line)) : paragraphs(section('Eligibility')).join(' ');
  if (!funding || !/\beach fellow receives a monthly stipend\b/i.test(funding) || !requirements) return { reason: 'missing_evidence' };
  const location = article ? eligibility : paragraphs(section('About the Reagan-Fascell Democracy Fellowship'))[0];
  if (!location || !/\bWashington,\s*D\.?C\.?\b/i.test(location)) return { reason: 'missing_evidence' };

  const title = `${program.name} ${edition.replace('-', '–')}`;
  const deadline = { deadlineAt: date + 'T00:00:00.000Z', deadlinePrecision: 'date_only' as const };
  const status = deadlineIsCurrent(deadline, now) ? 'open' : 'closed';
  const evidence = (excerpt: string) => ({ source_url: url, excerpt: excerpt.slice(0, 1000) });
  const applicationText = clean(application.text());
  return { candidate: {
    officialSourceId: source.id, title, institution: source.institutionName, sourcePageUrl: url,
    applicationUrl: program.portal, applicantType: 'mixed', applicationRoute: 'direct_application',
    benefitType: 'mobility_aid', categories: ['bolsas', 'intercambios'], geographicScopeKind: 'global',
    stateCode: null, cityName: null, reviewStatus: 'needs_information', opportunityStatus: status,
    ...deadline, requirementsText: `Realização em Washington, D.C., Estados Unidos. ${requirements.slice(0, 1800)}`,
    amountText: funding.slice(0, 1000),
    evidenceJson: {
      deadline_at: evidence(deadlines[0]), opportunity_status: evidence(`${deadlines[0]} ${applicationText}`),
      eligibility_br: evidence(eligibility), requirements: evidence(requirements),
      application_route: evidence(applicationText), amount: evidence(funding), location: evidence(location),
    },
    extractionMethod: 'html',
    contentHash: createHash('sha256').update(JSON.stringify({ title, date, status, eligibility, requirements, funding, location, applicationText, application: program.portal })).digest('hex'),
  } };
}
