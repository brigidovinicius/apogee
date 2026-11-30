import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { beforeAll, afterAll, beforeEach, expect, it, vi } from "vitest";
import type { PoolClient } from "pg";
const state = vi.hoisted(() => ({ db: null as PGlite | null }));
vi.mock("@/lib/db/client", () => ({ withAdminTransaction: (work: (client: PoolClient) => Promise<unknown>) =>
  state.db!.transaction(tx => work(tx as unknown as PoolClient)) }));
vi.mock("@/lib/ingestion/fetch-source", () => ({ fetchOfficialResource: vi.fn() }));
import { fetchOfficialResource } from "@/lib/ingestion/fetch-source";
import { runScheduledLeadProcessing } from "@/lib/discovery/process-leads";
import { isOfficialSourceUrl } from "@/lib/ingestion/validate-url";
import { loadActiveOfficialSources } from "@/lib/ingestion/official-source-registry";
import { prepareSourceExpansion } from "@/lib/discovery/source-expansion";
import { recheckKnownOpportunities } from "@/lib/ingestion/recheck";
import { discoveryDocument } from "@/lib/discovery/documents";
import { crawlDiscovery } from "@/lib/discovery/crawl";
import { knownOpportunityUrls, saveDiscoveryLeads } from "@/lib/discovery/watchlist";
import { NED_FELLOWSHIP_INDEX, NED_FELLOWSHIP_TARGET, NED_NEWS_FEED, prepareNedFellowship } from "@/lib/ingestion/ned-fellowships";
import { publishedOpportunityPredicate } from "@/lib/db/publication-filter";
import { UFSC_PPGRGV_ADMISSION_URL } from "@/lib/ingestion/ufsc-discovery-policy";

const parent = "https://official.example.org/";
const target = "exp-source-expansion-test";
let url = parent + "calls/research";
let title = "Bolsa de pesquisa em tecnologia";
let deadline = "31/12/2099";
let parentHasLink = true;
let changeOrganizer = false;
const resource = (html: string) => ({ body: Buffer.from(html), contentType: "text/html",
  hash: createHash("sha256").update(html).digest("hex"), cached: false });

beforeAll(async () => {
  vi.stubEnv("DATABASE_EDITOR_URL", "postgresql://isolated-test.invalid/unused");
  state.db = new PGlite({ extensions: { pgcrypto } });
  const dir = new URL("../../db/migrations/", import.meta.url);
  for (const name of (await readdir(dir)).filter(name => name.endsWith(".sql")).sort()) {
    await state.db.exec(await readFile(new URL(name, dir), "utf8"));
  }
  await state.db.query(`insert into discovery_targets(id,name,organizer,kind,official_url,evidence_url,
    enabled,official_verified_at,official_verified_url,official_verified_by,official_review_note,priority)
    values($1,'Chamadas oficiais','Instituto oficial','site',$2,$2,true,now(),$2,'test',
      'Autoria oficial e condições de consulta verificadas no teste.',60)`, [target, parent]);
}, 30000);
afterAll(async () => { await state.db?.close(); vi.unstubAllEnvs(); });
beforeEach(async () => {
  url = parent + "calls/research"; title = "Bolsa de pesquisa em tecnologia";
  deadline = "31/12/2099"; parentHasLink = true; changeOrganizer = false;
  await state.db!.exec("delete from discovery_leads; delete from ingestion_runs; delete from opportunity_management_events; delete from opportunity_revisions; delete from opportunity_sources; delete from opportunities; delete from official_sources where id like 'auto-page-%' or id='disabled-test'");
  await state.db!.query("update discovery_targets set organizer='Instituto oficial',official_url=$2,official_verified_url=$2,topics='{}' where id=$1", [target, parent]);
  vi.mocked(fetchOfficialResource).mockImplementation(async requested => {
    if (requested === parent) return resource(parentHasLink ? `<main><a href="${url}">${title}</a></main>` : "<main>Sem chamada</main>");
    if (changeOrganizer) await state.db!.query("update discovery_targets set organizer='Operador alterou' where id=$1", [target]);
    return resource(`<article><h1>${title}</h1><p>Inscrições abertas até ${deadline}.</p>
      <p>Estudantes de graduação podem participar do processo seletivo. Inscreva-se pelo formulário de inscrição.</p></article>`);
  });
});

async function addLead(legacy = false) {
  await state.db!.query(`insert into discovery_leads(target_id,url,title,processing_status,processing_reason,processing_attempts)
    values($1,$2,$3,$4,$5,$6)`, [target, url, title, legacy ? "blocked" : "pending", legacy ? "scope_unverified" : null, legacy ? 1 : 0]);
}

it("publishes EDISS and Cosmo discovery through their existing sources and preserves eligibility and deduplication", async () => {
  const ediss = "https://www.master-ediss.eu/";
  const admission = ediss + "admission/";
  const cosmo = "https://www.cosmohacks.com/";
  const devpost = "https://cosmohacks.devpost.com/";
  const testTime = '2026-11-30T12:00:00Z';
  const entries = [
    { targetId: "global-ediss-programme-news", sourceId: "erasmus-mundus-ediss-2027", root: ediss, detail: admission,
      base: admission, domains: ["www.master-ediss.eu"], paths: ["/admission/"], title: "EDISS" },
    { targetId: "global-cosmo-hacks-organizer", sourceId: "cosmo-hacks-2026", root: cosmo, detail: cosmo,
      base: devpost, domains: ["cosmohacks.devpost.com", "www.cosmohacks.com"], paths: ["/"], title: "Cosmo Hacks" },
  ];
  const fixtures: Record<string, string> = {
    [ediss]: '<main><a href="/admission/">Admission</a><a href="/news/seminar/">Academic seminar</a></main>',
    [admission]: `<main><p>All applicants are welcome to apply regardless of nationality.</p>
      <p>The application round with Erasmus Mundus Scholarships for the 7th EDISS intake
      (academic year September 2027 – August 2029) will open on 16 November 2026 at 8:00 am Helsinki time and close on
      12 January 2027 at 3:00 pm Helsinki time.</p><a href="https://opintopolku.fi/konfo/en/koulutus/example">Apply</a></main>`,
    [cosmo]: `<main><p>Build from December 19, 2026 at 10:00 AM CST through January 18, 2027 at 4:00 PM CST.
      Registration stays open until the submission deadline.</p><h3>Can international students participate?</h3><p>Yes.</p>
      <a href="${devpost}">Register</a></main>`,
  };
  try {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(testTime));
    for (const entry of entries) {
      await state.db!.query(`insert into official_sources(id,name,institution_name,institution_acronym,source_type,base_url,
        allowed_domains,allowed_path_prefixes,listing_urls,extraction_mode,active,verification_status)
        values($1,$2,$2,'','official_reference',$3,$4,$5,ARRAY[$3],'manual_assisted',true,'verified')`,
      [entry.sourceId, entry.title, entry.base, entry.domains, entry.paths]);
      await state.db!.query(`insert into discovery_targets(id,name,organizer,kind,official_url,evidence_url,topics,
        enabled,official_verified_at,official_verified_url,official_verified_by,official_review_note,priority)
        values($1,$2,$2,'site',$3,$3,array['eligibility-br-required'],
        true,now(),$3,'test','Fonte oficial e escopo verificados para o teste.',60)`, [entry.targetId, entry.title, entry.root]);
    }
    const read = (url: string) => ({ ...resource(fixtures[url]), finalUrl: url });
    vi.mocked(fetchOfficialResource).mockImplementation(async requested => {
      if (!fixtures[requested]) throw Error('Unexpected URL: ' + requested);
      return read(requested);
    });
    for (const entry of entries) {
      const target = { id: entry.targetId, official_url: entry.root, name: entry.title };
      const root = read(entry.root);
      const crawled = await crawlDiscovery(target, { id: entry.targetId } as Parameters<typeof crawlDiscovery>[1], root, root.hash, await knownOpportunityUrls(), false);
      expect(crawled.leads[0]).toMatchObject({ url: entry.detail, discoveryPath: [entry.root] });
      expect(await saveDiscoveryLeads(entry.targetId, [crawled.leads[0]])).toBe(1);
    }
    expect(await runScheduledLeadProcessing()).toMatchObject({ created: 2, published: 2, sourcesRegistered: 0, blocked: 0 });
    const list = async () => (await state.db!.query<{ id: string; official_source_id: string }>(
      `select o.id,o.official_source_id from opportunities o where ${publishedOpportunityPredicate.replaceAll("now()", "$1::timestamptz")}
       order by o.official_source_id`, [testTime])).rows;
    const published = await list();
    expect(published.map(row => row.official_source_id)).toEqual(["cosmo-hacks-2026", "erasmus-mundus-ediss-2027"]);
    expect((await state.db!.query(`select verification_method,ingestion_origin,evidence_json->'eligibility_br'->>'source_url' as evidence_url
      from opportunities order by official_source_id`)).rows).toEqual([
      { verification_method: "automatic", ingestion_origin: "automatic", evidence_url: cosmo },
      { verification_method: "automatic", ingestion_origin: "automatic", evidence_url: admission },
    ]);
    expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 0, published: 0 });
    for (const entry of entries) {
      // Rediscovery of the same edition still uses the original catalogue ID.
      await state.db!.query("update discovery_leads set status='new',processing_status='pending',processing_next_at=now() where target_id=$1", [entry.targetId]);
    }
    expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 2, created: 0, published: 0, reasons: { unchanged: 2 } });
    expect(await list()).toEqual(published);
    fixtures[admission] = fixtures[admission].replace("</main>", "<p>Applicants from Brazil are not eligible.</p></main>");
    const source = (await loadActiveOfficialSources()).find(row => row.id === entries[0].sourceId)!;
    await state.db!.query('update opportunities set next_source_check_at=now() where official_source_id=$1', [source.id]);
    expect(await recheckKnownOpportunities(source, 1, async body => body.toString('utf8'))).toMatchObject({ failed: 0, published: 0 });
    expect((await list()).map(row => row.official_source_id)).toEqual(["cosmo-hacks-2026"]);
  } finally {
    vi.useRealTimers();
    await state.db!.query("delete from discovery_leads where target_id=any($1)", [entries.map(entry => entry.targetId)]);
    await state.db!.query("delete from discovery_targets where id=any($1)", [entries.map(entry => entry.targetId)]);
    await state.db!.exec("delete from ingestion_runs; delete from opportunity_management_events; delete from opportunity_revisions; delete from opportunity_sources; delete from opportunities");
    await state.db!.query("delete from official_sources where id=any($1)", [entries.map(entry => entry.sourceId)]);
  }
});

it('follows a NED announcement into two distinct automatically published fellowships', async () => {
  const index = NED_FELLOWSHIP_INDEX;
  const announcement = 'https://www.ned.org/ned-opens-applications-for-2027-2028-democracy-fellowships/';
  const hurford = index + 'hurford-youth-fellows-program/';
  const reagan = index + 'reagan-fascell-democracy-fellows-program/applying-for-a-fellowship/';
  const indexHtml = `<link rel="alternate" type="application/rss+xml" href="${NED_NEWS_FEED}"><main></main>`;
  const announcementHtml = `<main><article class="post"><header class="entry-header"><h1>NED Opens Applications</h1></header>
    <div class="entry-content"><a href="${hurford}">Learn more and apply.</a>
    <a href="${reagan}">Learn more and apply.</a><a href="https://example.org/">Learn more and apply.</a></div></article></main>`;
  const hurfordHtml = `<main><article class="page"><header class="entry-header"><h1>Hurford Youth Fellows Program</h1></header>
    <div class="entry-content"><h2>Call for Applications</h2>
    <p>NED invites youth leaders from around the world to apply for the 2027 Hurford Youth Fellows Program in Washington, DC.</p>
    <p>Eligibility: Applicants must be 30 or younger.</p><p>Financial Support: Each fellow receives a monthly stipend and roundtrip travel.</p>
    <p>How to Apply: Use the <a href="https://hurford.nedfellowships.org/">Online Application System</a>.</p>
    <ul><li><strong>Applications:</strong> December 7, 2026</li><li>Recommendation Letters: December 11, 2026</li></ul></div></article></main>`;
  const section = (heading: string, content: string) => `<li><h3>${heading}</h3><div class="faq-content"><p>${content}</p></div></li>`;
  const reaganHtml = `<main><div class="faq-page"><ul class="faq-list">
    ${section('About the Reagan-Fascell Democracy Fellowship', 'The programme takes place in Washington, D.C.')}
    ${section('Scholarly Track', 'The program is intended primarily for practitioners from around the world.')}
    ${section('Eligibility', 'Practitioners must have experience supporting democracy.')}
    ${section('How to Apply', 'Create an account through <a href="https://www.nedfellowships.org/">our online portal</a>.')}
    ${section('Application Deadlines', 'The application deadline for the 2027-2028 Reagan-Fascell Democracy Fellows Program is January 5, 2027, with letters of recommendation due by no later than January 12, 2027.')}
    ${section('Program Details', 'Financial Support: Each fellow receives a monthly stipend and health insurance.')}
    </ul></div></main>`;
  const fixture: Record<string, [string, string]> = {
    [index]: ['index.html', indexHtml],
    [NED_NEWS_FEED]: ['feed.xml', `<rss><channel><item><link>${announcement}?utm_source=rss</link></item>
      <item><link>${index}generic-news/</link></item></channel></rss>`],
    [announcement]: ['announcement.html', announcementHtml],
    [hurford]: ['hurford.html', hurfordHtml],
    [reagan]: ['reagan-apply.html', reaganHtml],
  };
  const captureDirectory = process.env.RADAR_TEST_NED_CAPTURE_DIR;
  const captures = new Map<string, ReturnType<typeof resource> & { finalUrl: string }>();
  for (const [pageUrl, [file, fallback]] of Object.entries(fixture)) {
    const html = captureDirectory ? await readFile(`${captureDirectory}/${file}`, 'utf8') : fallback;
    captures.set(pageUrl, { ...resource(html), finalUrl: pageUrl,
      contentType: file.endsWith('.xml') ? 'application/rss+xml' : 'text/html' });
  }
  await state.db!.query(`insert into discovery_targets(id,name,organizer,kind,official_url,evidence_url,topics,
    enabled,official_verified_at,official_verified_url,official_verified_by,official_review_note,priority)
    values($1,'Fellowships','National Endowment for Democracy','site',$2,$2,array['bolsas','intercambios','eligibility-br-required'],
      true,now(),$2,'test','Fonte e escopo verificados para teste de regressão.',60)`, [NED_FELLOWSHIP_TARGET,index]);
  try {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-26T21:00:00Z'));
    vi.mocked(fetchOfficialResource).mockImplementation(async requested => {
      const capture = captures.get(requested);
      if (!capture) throw Error('Unexpected URL: ' + requested);
      return capture;
    });
    const root = captures.get(index)!;
    const source = { id: NED_FELLOWSHIP_TARGET } as Parameters<typeof crawlDiscovery>[1];
    const ned = { id: source.id, official_url: index, name: 'Fellowships' };
    const calls = discoveryDocument(captures.get(announcement)!, announcement, index);
    expect(calls.links.map(link => link.url)).toEqual([hurford, reagan]);
    const crawled = await crawlDiscovery(ned, source, root, root.hash, new Set(), false);
    expect(crawled).toMatchObject({ pagesChecked: 3, failures: 0 });
    expect(crawled.leads.map(link => link.url).sort()).toEqual([hurford, reagan].sort());
    if (!captureDirectory) expect(crawled.leads.every(link =>
      JSON.stringify(link.discoveryPath) === JSON.stringify([index, NED_NEWS_FEED, announcement]))).toBe(true);
    expect(await saveDiscoveryLeads(source.id, crawled.leads)).toBe(2);
    expect(await runScheduledLeadProcessing()).toMatchObject({ created: 2, published: 2, sourcesRegistered: 2, failed: 0 });
    const records = await state.db!.query(`select o.verification_method,(o.deadline_at at time zone 'UTC')::date::text deadline,
      o.deadline_precision,x.source_page_url,x.application_url
      from opportunities o join opportunity_sources x on x.opportunity_id=o.id order by o.deadline_at`);
    expect(records.rows).toEqual([
      { verification_method: 'automatic', deadline: '2026-12-07', deadline_precision: 'date_only', source_page_url: hurford, application_url: 'https://hurford.nedfellowships.org/' },
      { verification_method: 'automatic', deadline: '2027-01-05', deadline_precision: 'date_only', source_page_url: reagan, application_url: 'https://www.nedfellowships.org/' },
    ]);
    const again = await crawlDiscovery(ned, source, root, root.hash, await knownOpportunityUrls(), false);
    expect(again.leads).toEqual([]);
    expect(await runScheduledLeadProcessing()).toMatchObject({ created: 0, published: 0 });
    const programmeSources = (await loadActiveOfficialSources()).filter(source => [hurford, reagan].includes(source.baseUrl));
    expect(programmeSources).toHaveLength(2);
    const hurfordSource = programmeSources.find(source => source.baseUrl === hurford)!;
    const excluded = hurfordHtml.replace('</div></article>', '<p>Residents of Brazil are not eligible.</p></div></article>');
    expect(prepareNedFellowship(excluded, hurfordSource)).toEqual({ reason: 'eligibility_br_excluded' });
    const unfunded = hurfordHtml.replace('Each fellow receives a monthly stipend and roundtrip travel.', 'A stipend is not provided.');
    expect(prepareNedFellowship(unfunded, hurfordSource)).toEqual({ reason: 'missing_evidence' });
    expect(() => discoveryDocument({ ...root, finalUrl: 'https://www.ned.org/' }, index, index)).toThrow('NED discovery URL changed');

    vi.setSystemTime(new Date('2027-01-06T12:00:00Z'));
    await state.db!.query('update opportunities set next_source_check_at=now()');
    for (const source of programmeSources) {
      expect(await recheckKnownOpportunities(source, 1, async body => body.toString('utf8')))
        .toMatchObject({ pagesChecked: 1, failed: 0, published: 0 });
    }
    expect((await state.db!.query("select count(*)::integer as n from opportunities where published_at is null and opportunity_status='closed'")).rows)
      .toEqual([{ n: 2 }]);
  } finally {
    vi.useRealTimers();
    await state.db!.query('delete from discovery_leads where target_id=$1', [NED_FELLOWSHIP_TARGET]);
    await state.db!.query('delete from discovery_targets where id=$1', [NED_FELLOWSHIP_TARGET]);
  }
});

it("reprocesses the UFSC call held for its written deadline and publishes the official CAPG route", async () => {
  const ufscTarget = "xlsx-20261014-001-ufsc";
  const root = "https://noticias.ufsc.br/";
  const detail = UFSC_PPGRGV_ADMISSION_URL;
  const application = "https://capg.sistemas.ufsc.br/inscricao/";
  const title = "Programa de Pós-Graduação em Recursos Genéticos Vegetais seleciona para mestrado e doutorado";
  const rootPage = `<main><a href="${detail}">${title}</a></main>`;
  const notice = `<section id="content"><article class="post" id="post-123"><h2>${title}</h2><div class="content">
    <p>O colegiado confirma que estão abertas, até 27 de janeiro de 2027, as inscrições para os cursos.</p>
    <p>Os candidatos fazem as inscrições pelo <a href="${application}">sistema CAPG</a>.</p></div></article></section>`;
  try {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T12:00:00Z"));
    await state.db!.query(`insert into discovery_targets(id,name,organizer,kind,official_url,evidence_url,
      enabled,official_verified_at,official_verified_url,official_verified_by,official_review_note,priority)
      values($1,'Notícias da UFSC','UFSC','site',$2,$2,true,now(),$2,'test','Fonte verificada no teste.',60)
      on conflict(id) do update set enabled=true,organizer='UFSC',official_url=$2,official_verified_url=$2,official_verified_at=now()`,
    [ufscTarget, root]);
    await state.db!.query(`insert into discovery_leads(target_id,url,title,discovery_path,processing_status,processing_reason,processing_attempts)
      values($1,$2,$3,ARRAY[$4],'blocked','invalid_deadline',1)`, [ufscTarget, detail, title, root]);
    await state.db!.query(`insert into ingestion_runs(started_at,finished_at,status,execution_metadata)
      select now(),now(),'completed_with_warnings',jsonb_build_object('component','discovery-lead','lead_id',id::text,'source_expansion_version',10)
      from discovery_leads where target_id=$1`, [ufscTarget]);
    vi.mocked(fetchOfficialResource).mockImplementation(async requested => {
      if (requested !== root && requested !== detail) throw Error('Unexpected URL: ' + requested);
      return { ...resource(requested === root ? rootPage : notice), finalUrl: requested };
    });
    expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 1, created: 1, published: 1, sourcesRegistered: 1 });
    const result = await state.db!.query(`select (o.deadline_at at time zone 'UTC')::date::text as deadline,
      o.verification_method,o.categories,o.publication_issue,s.application_url from opportunities o
      join opportunity_sources s on s.opportunity_id=o.id and s.is_primary
      where ${publishedOpportunityPredicate.replaceAll("now()", "$1::timestamptz")}`, ["2026-11-30T12:00:00Z"]);
    expect(result.rows).toEqual([{ deadline: "2027-01-27", verification_method: "automatic",
      categories: ["formacao"], publication_issue: null, application_url: application }]);
    expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 0, published: 0 });
  } finally {
    vi.useRealTimers();
    await state.db!.query("delete from discovery_leads where target_id=$1", [ufscTarget]);
  }
});

it.each([
  {rules:'Open to entrants from all countries.',published:1,reason:null},
  {rules:'The hackathon is not open to residents of Brazil.',published:0,reason:'eligibility_br_excluded'},
  {rules:'Only accepted teams may take part.',published:0,reason:'eligibility_br_unconfirmed'},
])('checks international rules inside native publication: $reason',async ({rules,published,reason})=>{
  title='Hackathon de tecnologia';
  await state.db!.query("update discovery_targets set topics=array['competicoes','eventos','eligibility-br-required']where id=$1",[target]);
  await addLead();
  vi.mocked(fetchOfficialResource).mockImplementation(async requested=>{
    if(requested===parent)return resource(`<a href="${url}">${title}</a>`);
    if(requested===url)return resource(`<main><h1>${title}</h1><p>Open to developers worldwide.</p><p>Inscrições abertas até 31/12/2099 pelo formulário de inscrição.</p><a href="${url}/rules">Official rules</a></main>`);
    if(requested===url+'/rules')return resource(`<main><h1>Official rules</h1><p>${rules}</p></main>`);
    throw Error('Unexpected request');
  });
  expect(await runScheduledLeadProcessing()).toMatchObject({created:published,published,sourcesRegistered:published,
    ...(reason?{reasons:{[reason]:1}}:{})});
  const rows=(await state.db!.query<{evidence_json:Record<string,unknown>}>('select evidence_json from opportunities')).rows;
  expect(rows).toHaveLength(published);
  if(published)expect(rows[0].evidence_json.eligibility_br).toMatchObject({source_url:url,supporting_url:url+'/rules',supporting_sha256:expect.stringMatching(/^[a-f0-9]{64}$/)});
});

it('adds global event discovery without reactivating paused targets on repeat',async()=>{
  const sql=await readFile(new URL('../../scripts/global-hackathon-discovery-20261113.sql',import.meta.url),'utf8');
  const ids=['global-wemakedevs-hackathons','global-google-developer-events','global-kiro-events'];
  try {
    await state.db!.exec(sql);
    const rows=(await state.db!.query<{id:string;topics:string[];official_url:string;official_verified_url:string}>('select id,topics,official_url,official_verified_url from discovery_targets where id=any($1)',[ids])).rows;
    expect(rows).toHaveLength(3);
    for(const row of rows){expect(row.topics).toContain('eligibility-br-required');expect(row.official_verified_url).toBe(row.official_url);}
    await state.db!.query('update discovery_targets set enabled=false,priority=1 where id=$1',[ids[0]]);
    await state.db!.exec(sql);
    expect((await state.db!.query('select enabled,priority from discovery_targets where id=$1',[ids[0]])).rows).toEqual([{enabled:false,priority:1}]);
  } finally {await state.db!.query('delete from discovery_targets where id=any($1)',[ids]);}
});

it('preserves organizer authority when a global structured event carries the Brazil policy', async () => {
  title = 'Hackathon de tecnologia';
  const calendar = 'https://luma.com/official-calendar';
  url = 'https://luma.com/workshop-global';
  await state.db!.query("update discovery_targets set topics=array['competicoes','eventos','eligibility-br-required'],official_url=$2,official_verified_url=$2 where id=$1", [target, calendar]);
  await addLead();
  const event = {
    '@type': 'Event', name: title, url, startDate: '2099-12-01T09:00:00Z',
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    location: { '@type': 'VirtualLocation', url: calendar },
    organizer: { '@type': 'Organization', name: 'Instituto oficial', url: calendar },
    description: 'Open to developers worldwide.',
    offers: { '@type': 'Offer', url, price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
  };
  vi.mocked(fetchOfficialResource).mockImplementation(async requested => resource(requested === calendar
    ? `<a href="${url}">${title}</a>`
    : `<script type="application/ld+json">${JSON.stringify(event)}</script><main><h1>${title}</h1><p>Open to developers worldwide.</p><a href="${url}">Register</a></main>`));
  expect(await runScheduledLeadProcessing()).toMatchObject({ created: 1, published: 1 });
  const source = (await loadActiveOfficialSources()).find(s => s.id.startsWith('auto-page-'))!;
  expect(source.notes).toContain('radar:eligibility-br-required:v1');
  expect(source.notes).toMatch(/; authority=https:\/\/luma\.com\/official-calendar$/);
});

it('discovers and automatically publishes the WeMakeDevs FAQ template, then withdraws a closed registration', async () => {
  const index = 'https://www.wemakedevs.org/hackathons';
  const detail = index + '/flagsmith';
  await state.db!.query("update discovery_targets set organizer='WeMakeDevs',official_url=$2,official_verified_url=$2,topics=array['competicoes','eventos','eligibility-br-required'] where id=$1", [target,index]);
  const listing = resource('<h1>Hackathons</h1><a href="/hackathons/flagsmith">Remote Nov 26–29 Toggle Wars</a>');
  const links = discoveryDocument(listing,index,index).links.map(link => ({...link,discoveryPath:[index]}));
  expect(await saveDiscoveryLeads(target,links)).toBe(1);
  // Previously held real-world layout: retry once under the corrected adapter,
  // without resetting attempts or relaxing the geographic evidence requirement.
  await state.db!.query("update discovery_leads set processing_status='blocked',processing_reason='eligibility_br_unconfirmed',processing_attempts=1,processed_at=now() where target_id=$1",[target]);
  await state.db!.query(`insert into ingestion_runs(started_at,finished_at,status,execution_metadata)
    select now(),now(),'completed',jsonb_build_object('component','discovery-lead','lead_id',id,'source_expansion_version',7)
    from discovery_leads where target_id=$1`,[target]);
  let closed = false;
  const html = await readFile(new URL('./fixtures/wemakedevs-flagsmith.html',import.meta.url),'utf8');
  vi.mocked(fetchOfficialResource).mockImplementation(async requested => {
    if(requested===index)return listing;
    if(requested===detail)return resource(closed ? html.replace('</body>','<p>Registration closed.</p></body>') : html);
    throw Error('Unexpected URL');
  });
  expect(await runScheduledLeadProcessing()).toMatchObject({created:1,published:1,sourcesRegistered:1});
  expect((await state.db!.query('select verification_method,deadline_at,deadline_precision,event_starts_at from opportunities')).rows)
    .toEqual([{verification_method:'automatic',deadline_at:null,deadline_precision:'not_informed',event_starts_at:'2099-11-26'}]);
  expect(await runScheduledLeadProcessing()).toMatchObject({leadsChecked:0,created:0,published:0});
  const source=(await loadActiveOfficialSources()).find(s=>s.id.startsWith('auto-page-'))!;
  await state.db!.query('update opportunities set next_source_check_at=now() where official_source_id=$1',[source.id]);
  closed=true;
  expect(await recheckKnownOpportunities(source,1,async body=>body.toString('utf8'))).toMatchObject({failed:0,published:0,pagesChecked:1});
  expect((await state.db!.query('select published_at from opportunities')).rows).toEqual([{published_at:null}]);
});

it('withdraws an automatically published international event when its linked rules exclude Brazil on recheck',async()=>{
  title='Hackathon de tecnologia';
  await state.db!.query("update discovery_targets set topics=array['competicoes','eventos','eligibility-br-required']where id=$1",[target]);
  await addLead();
  let excluded=false;
  vi.mocked(fetchOfficialResource).mockImplementation(async requested=>{
    if(requested===parent)return resource(`<a href="${url}">${title}</a>`);
    if(requested===url)return resource(`<main><h1>${title}</h1><p>Open to developers worldwide.</p><p>Inscrições abertas até 31/12/2099 pelo formulário de inscrição.</p><a href="${url}/rules">Official rules</a></main>`);
    if(requested===url+'/rules')return resource(`<main><h1>Rules</h1><p>${excluded?'Not open to residents of Brazil.':'Open to entrants from all countries.'}</p></main>`);
    throw Error('Unexpected request');
  });
  expect(await runScheduledLeadProcessing()).toMatchObject({created:1,published:1});
  const source=(await loadActiveOfficialSources()).find(s=>s.id.startsWith('auto-page-'))!;
  expect(source.notes).toContain('radar:eligibility-br-required:v1');
  await state.db!.query('update opportunities set next_source_check_at=now()where official_source_id=$1',[source.id]);
  excluded=true;
  expect(await recheckKnownOpportunities(source,1,async body=>body.toString('utf8'))).toMatchObject({failed:0,published:0,pagesChecked:2});
  expect((await state.db!.query('select published_at,publication_issue from opportunities')).rows)
    .toEqual([{published_at:null,publication_issue:'unconfirmed_on_recheck'}]);
  expect((await state.db!.query("select action from opportunity_management_events where action='withdraw'")).rows).toEqual([{action:'withdraw'}]);
});

it('adds the requested space discovery sources idempotently and preserves later administrator settings',async()=>{
  const sql=await readFile(new URL('../../scripts/space-discovery-targets-20261112.sql',import.meta.url),'utf8');
  const ids=['exp-inpe-eventos','exp-inpe-oportunidades','exp-aeb-noticias','exp-aeb-escola'];
  try {
    await state.db!.exec(sql);
    const targets=await state.db!.query<{id:string;official_url:string;official_verified_url:string;topics:string[]}>(
      'select id,official_url,official_verified_url,topics from discovery_targets where id=any($1)',[ids]);
    expect(targets.rows).toHaveLength(4);
    for(const row of targets.rows){
      expect(row.official_verified_url).toBe(row.official_url);
      expect(row.topics).toContain('astronomia');
      expect(row.official_url).toMatch(/^https:\/\/www\.gov\.br\/(?:inpe|aeb)\//);
    }
    await state.db!.query("update discovery_targets set enabled=false,priority=1 where id=$1",[ids[0]]);
    await state.db!.exec(sql);
    expect((await state.db!.query('select enabled,priority from discovery_targets where id=$1',[ids[0]])).rows)
      .toEqual([{enabled:false,priority:1}]);
  } finally { await state.db!.query('delete from discovery_targets where id=any($1)',[ids]); }
});

it('publishes a verified page with a fully stated written deadline through the automatic transaction', async () => {
  deadline = '10 de novembro de 2099';
  await addLead(true);
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 1, created: 1, published: 1 });
  expect((await state.db!.query('select deadline_at::date::text as deadline,publication_issue from opportunities')).rows)
    .toEqual([{ deadline: '2099-11-10', publication_issue: null }]);
  expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 0, published: 0 });
});

it('records a missing deadline explicitly instead of reporting an undifferentiated candidate failure', async () => {
  deadline = '';
  await addLead();
  expect(await runScheduledLeadProcessing()).toMatchObject({ published: 0, reasons: { invalid_deadline: 1 } });
  expect((await state.db!.query("select id from official_sources where id like 'auto-page-%'")).rows).toHaveLength(0);
});

it('records an unrecognized layout without registering or publishing its page', async () => {
  await addLead();
  vi.mocked(fetchOfficialResource).mockImplementation(async requested => requested === parent
    ? resource(`<a href="${url}">${title}</a>`)
    : resource(`<div><h1>${title}</h1><p>Inscrições abertas até 31/12/2099 pelo formulário de inscrição.</p></div>`));
  expect(await runScheduledLeadProcessing()).toMatchObject({ published: 0, reasons: { detail_layout_unrecognized: 1 } });
  expect((await state.db!.query('select id from opportunities')).rows).toHaveLength(0);
});

it('does not register a newly readable page without an evidenced Radar category', async () => {
  title = 'Edital de patrocínio para projetos';
  await addLead();
  vi.mocked(fetchOfficialResource).mockImplementation(async requested => requested === parent
    ? resource(`<a href="${url}">${title}</a>`)
    : resource(`<body class="single-post"><div id="Subheader"><h1 class="title">${title}</h1></div><div id="Content"><div class="post-wrapper-content"><div class="the_content_wrapper"><p>Inscrições abertas até 31/12/2099 pelo formulário de inscrição. Financiamento e apoio a projetos de inovação.</p></div></div></div></body>`));
  expect(await runScheduledLeadProcessing()).toMatchObject({ created: 0, published: 0, sourcesRegistered: 0,
    reasons: { candidate_unconfirmed: 1 } });
  expect((await state.db!.query("select id from official_sources where id like 'auto-page-%'")).rows).toHaveLength(0);
  expect((await state.db!.query('select id from opportunities')).rows).toHaveLength(0);
});

it.each(['Instituto Butantan', 'Instituto Butantan / CFBio'])('rejects the known CFBio authority mismatch before transport: %s', async organizer => {
  vi.mocked(fetchOfficialResource).mockClear();
  expect(await prepareSourceExpansion({ url: 'https://cfbio.gov.br/chamada/', title, target_id: target,
    target_official_url: 'https://cfbio.gov.br/category/noticias/', target_verified_at: new Date().toISOString(),
    target_verified_url: 'https://cfbio.gov.br/category/noticias/', target_enabled: true,
    target_organizer: organizer })).toEqual({ reason: 'source_authority_unverified' });
  expect(fetchOfficialResource).not.toHaveBeenCalled();
});

it.each(['CFBio', 'Conselho Federal de Biologia (CFBio)'])('permits a separately verified CFBio target with its actual organizer: %s', async organizer => {
  const root = 'https://cfbio.gov.br/category/noticias/', detailUrl = 'https://cfbio.gov.br/chamada/';
  vi.mocked(fetchOfficialResource).mockImplementation(async requested => requested === root
    ? resource(`<a href="${detailUrl}">${title}</a>`)
    : resource(`<article><h1>${title}</h1><p>Inscrições abertas até 31/12/2099 pelo formulário de inscrição.</p></article>`));
  expect(await prepareSourceExpansion({ url: detailUrl, title, target_id: target, target_official_url: root,
    target_verified_at: new Date().toISOString(), target_verified_url: root, target_enabled: true,
    target_organizer: organizer })).toMatchObject({ source: { institutionName: organizer },
    candidate: { deadlineAt: '2099-12-31' } });
});

it.each([{ path: [parent.slice(0, -1)] }, { path: [parent] }, { path: [] }])("revalidates and publishes a verified origin stored without its implicit slash ($path)", async ({ path }) => {
  const rawParent = parent.slice(0, -1);
  await state.db!.query('update discovery_targets set official_url=$2,official_verified_url=$2 where id=$1', [target, rawParent]);
  await addLead(true);
  await state.db!.query('update discovery_leads set discovery_path=$2 where target_id=$1', [target, path]);
  await state.db!.query(`insert into ingestion_runs(started_at,finished_at,status,execution_metadata)
    select now(),now(),'completed_with_warnings',jsonb_build_object('component','discovery-lead','lead_id',id::text,'source_expansion_version',3)
    from discovery_leads where target_id=$1`, [target]);
  expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 1, sourcesRegistered: 1, created: 1, published: 1 });
  const audit = (await state.db!.query<{ execution_metadata: Record<string, unknown> }>(
    "select execution_metadata from ingestion_runs where execution_metadata->>'source_expansion_version'='10'" )).rows[0].execution_metadata;
  expect(audit).toMatchObject({ source_registration: { targetUrl: rawParent, discoveryPath: [parent] } });
  expect((await state.db!.query('select official_url,official_verified_url from discovery_targets where id=$1', [target])).rows)
    .toEqual([{ official_url: rawParent, official_verified_url: rawParent }]);
  expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 0, published: 0 });
});

it.each(['https://other.example.org/', parent + '?other=1', parent.replace('https:', 'http:')])("does not treat another authority or document as the verified origin (%s)", async firstDocument => {
  const rawParent = parent.slice(0, -1);
  await state.db!.query('update discovery_targets set official_url=$2,official_verified_url=$2 where id=$1', [target, rawParent]);
  await addLead();
  await state.db!.query('update discovery_leads set discovery_path=$2 where target_id=$1', [target, [firstDocument]]);
  vi.mocked(fetchOfficialResource).mockClear();
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 0, published: 0,
    reasons: { source_authority_unverified: 1 } });
  expect(fetchOfficialResource).not.toHaveBeenCalled();
});

it("recovers a legacy blocked link, registers one exact source and publishes atomically and idempotently", async () => {
  await addLead(true);
  expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 1, sourcesRegistered: 1, created: 1, published: 1 });
  const sources = (await loadActiveOfficialSources()).filter(source => source.id.startsWith("auto-page-"));
  expect(sources).toHaveLength(1);
  expect(isOfficialSourceUrl(url, sources)).toBe(true);
  expect(isOfficialSourceUrl(url + "/unverified", sources)).toBe(false);
  expect(isOfficialSourceUrl(url + "?other=1", sources)).toBe(false);
  expect(isOfficialSourceUrl(parent + "calls/another", sources)).toBe(false);
  expect((await state.db!.query("select review_status,publication_issue,verification_method from opportunities")).rows)
    .toEqual([{ review_status: "approved", publication_issue: null, verification_method: "automatic" }]);
  const audit = (await state.db!.query<{ execution_metadata: Record<string, unknown> }>(
    "select execution_metadata from ingestion_runs where execution_metadata->>'component'='discovery-lead'" )).rows[0].execution_metadata;
  expect(audit).toMatchObject({ sources_registered: 1, source_expansion_version: 10,
    source_registration: { targetUrl: parent, organizer: "Instituto oficial", pageHash: expect.stringMatching(/^[a-f0-9]{64}$/) } });
  expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 0, sourcesRegistered: 0, published: 0 });
});

it("rolls back source registration when opportunity persistence fails", async () => {
  await state.db!.exec("alter table opportunities add constraint test_reject_title check(title not like 'Rollback%')");
  title = "Rollback bolsa de pesquisa";
  await addLead();
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 0, created: 0, retried: 1 });
  expect((await state.db!.query("select id from official_sources where id like 'auto-page-%'")).rows).toHaveLength(0);
  expect((await state.db!.query("select id from opportunities")).rows).toHaveLength(0);
  await state.db!.exec("alter table opportunities drop constraint test_reject_title");
});

it("never shadows or reactivates an operator's disabled source", async () => {
  await state.db!.query(`insert into official_sources(id,name,institution_name,institution_acronym,source_type,base_url,
    allowed_domains,allowed_path_prefixes,listing_urls,extraction_mode,active,verification_status)
    values('disabled-test','Pausada','Instituto oficial','','official_reference',$1,
      array['official.example.org'],array['/calls/'],array[$1],'html',false,'verified')`, [parent + "calls/"]);
  await addLead();
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 0, published: 0,
    reasons: { source_registration_conflict: 1 } });
  expect((await state.db!.query("select active from official_sources where id='disabled-test'")).rows).toEqual([{ active: false }]);
});

it("does not grant authority to another domain and does not fetch it", async () => {
  url = "https://another.example.org/bolsa";
  await addLead(true);
  vi.mocked(fetchOfficialResource).mockClear();
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 0, published: 0,
    reasons: { source_authority_unverified: 1 } });
  expect(fetchOfficialResource).not.toHaveBeenCalled();
  expect(await runScheduledLeadProcessing()).toMatchObject({ leadsChecked: 0 });
});

it("requires the parent link to remain present before fetching the detail", async () => {
  parentHasLink = false;
  await addLead();
  vi.mocked(fetchOfficialResource).mockClear();
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 0, published: 0,
    reasons: { source_link_missing: 1 } });
  expect(fetchOfficialResource).toHaveBeenCalledTimes(1);
});

it("rejects expired applications before registering a source", async () => {
  deadline = "31/12/2000";
  await addLead();
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 0, published: 0,
    reasons: { invalid_deadline: 1 } });
});

it("discards source registration if an operator changes organizer identity during network I/O", async () => {
  changeOrganizer = true;
  await addLead();
  expect(await runScheduledLeadProcessing()).toMatchObject({ sourcesRegistered: 0, published: 0,
    reasons: { source_changed: 1 } });
});
