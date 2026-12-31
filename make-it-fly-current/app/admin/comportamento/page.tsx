import { getGrokSales } from "@/lib/admin/grok-sales";
import { GrokSalesPanel } from "@/components/admin/grok-sales";
import { TrafficLink } from "@/components/admin/traffic-link";
import { TrafficPanel } from "@/components/admin/traffic-panel";
import { getTrafficOverview } from "@/lib/admin/traffic";
import Link from "next/link";
import { AdminPageHeader, MetricCard, adminStyles as styles } from "@/components/admin/admin-ui";
import { PagePanel } from "@/components/admin/page-panel";
import { getPageOverview } from "@/lib/admin/pages";
import { pageQuery } from "@/lib/admin/page-report";
import { ContentPanel } from "@/components/admin/content-panel";
import { getContentOverview } from "@/lib/admin/content";
import { contentQuery } from "@/lib/admin/content-report";
import { PilotPanel } from "@/components/admin/pilot-panel";
import { getPilotOverview } from "@/lib/admin/pilot";
import { pilotIds, pilotPages } from "@/lib/pilot-contract";
import { pilotQuery } from "@/lib/admin/pilot-report";
import { BehaviorCoverage } from "@/components/admin/behavior-coverage";
import { BehaviorFilters } from "@/components/admin/behavior-filters";
import { BehaviorEvents, EventRows } from "@/components/admin/behavior-events";
import { BehaviorInsightsPanel } from "@/components/admin/behavior-insights";
import { CtaReport } from "@/components/admin/cta-report";
import { GrokInsights } from "@/components/admin/grok-insights";
import { getBehaviorOverview } from "@/lib/admin/behavior";
import { BEHAVIOR_METRICS } from "@/lib/admin/behavior-insights";
import { devices, events, groups, pages, reportQuery, targets, type BehaviorParams } from "@/lib/admin/behavior-scope";
import type { BehaviorReport } from "@/lib/admin/behavior-report";
import { surfaces } from "@/lib/cta-contract";
import ui from "@/components/admin/behavior-report.module.css";

export const dynamic = "force-dynamic";
const format = (value: number) => value.toLocaleString("pt-BR");
const date = (day?: string | null) => day ? day.split("-").reverse().join("/") : "Sem registro";
const rate = (part: number, base: number) => base > 0 && part <= base
  ? (part / base).toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 1 }) : "Sem base";
const box = styles.surface + " " + ui.block;
const annual = [
  ["annual_offer", "section_view", "annual_price"], ["annual_offer", "action", "annual_choose"],
  ["annual_summary", "section_view", "account_ready"], ["annual_summary", "action", "checkout_start"],
  ["annual_summary", "section_view", "confirmed_return"],
];

function Categories({ report }: { report: BehaviorReport }) {
  const { byPage, filter, enabled, range, rows, readings, clicked } = report;
  const selected = filter.pagina !== "all";
  const actions = rows.filter(row => row.event === "action");
  const n = byPage.filter(p => p.hasData).length;
  const open = (pagina: string) => "/admin/comportamento?" + reportQuery({
    ...filter, pagina, bloco: 1, evento: "all", busca: "",
  }) + "#acoes";
  return <section className={box} aria-labelledby="coverage-title">
    <h2 id="coverage-title">{selected ? pages[filter.pagina] : "Páginas e cobertura"}</h2>
    {selected ? <>
      <p>Primeiro registro disponível nesta seleção de página e dispositivo · {date(byPage[0].first)}</p>
      {groups[filter.pagina] && <p className={ui.scope}>Histórico compartilhado · {groups[filter.pagina]}. Os números representam o grupo inteiro.</p>}
      {!byPage[0].hasData && <p role="status">Sem eventos registrados no período. Isso não permite concluir que ninguém acessou a página.</p>}
      {!Object.hasOwn(surfaces, filter.pagina) && <p>Esta categoria tem medição básica, sem mapa de seções e botões.</p>}
      <div><Link data-ap-button="secondary" href={open("all")}>Voltar a todas as páginas</Link></div>
    </> : <>
      {!n && <p role="status">Ainda não há registros de comportamento neste período e dispositivo.</p>}
      <p>{n} de {byPage.length} categorias com registros. Escolha uma para abrir o detalhe no mesmo período e dispositivo.</p>
      {readings > 0 && <p><strong>{format(readings)}</strong> leituras em foco · <strong>{format(clicked)}</strong> com clique em pelo menos um botão ({rate(clicked, readings)}). A taxa usa as leituras das categorias com esse acompanhamento.</p>}
      <p className={ui.hint}>O catálogo inclui grupos históricos. Um traço indica falta de histórico ou de base para a taxa. Zero indica que o indicador já tinha histórico e ficou sem eventos no período. A primeira data mostra o registro mais antigo ainda disponível, não a data de implantação.</p>
      <div className={ui.scroll} role="region" aria-label="Resumo de todas as categorias" tabIndex={0}>
        <table><thead><tr>{["Categoria", "Vistas", "Navegações", "Ações", "Filtros", "Leituras", "Com clique", "Taxa", "Primeiro registro"].map(s =>
          <th key={s} scope="col">{s}</th>)}</tr></thead>
          <tbody>{byPage.map(p => {
            const reading = Object.hasOwn(surfaces, p.page) && p.readings > 0;
            return <tr key={p.page}>
              <th scope="row"><Link prefetch={false} href={open(p.page)}>{p.label}</Link>
                <small>{groups[p.page] ? "Grupo compartilhado" : !Object.hasOwn(surfaces, p.page) ? "Medição básica" : ""}</small></th>
              {BEHAVIOR_METRICS.map(({ key }) => <td key={key}>{p.recorded.includes(key) ? format(p[key]) : "-"}</td>)}
              <td>{reading ? format(p.readings) : "-"}</td><td>{reading ? format(p.clicked) : "-"}</td>
              <td>{reading ? rate(p.clicked, p.readings) : "-"}</td><td>{date(p.first)}</td>
            </tr>;
          })}</tbody></table>
      </div>
    </>}
    <BehaviorCoverage key={filter.pagina} filter={filter} />
    {!enabled.cta && <p>O mapa de leitura está desativado neste ambiente. Contagens históricas podem aparecer na tabela.</p>}
    <h3>Detalhamento das ações</h3>
    <p className={ui.hint}>De {date(range.start)} a {date(range.end)}. Cada linha identifica uma ação registrada, inclusive confirmações. Uma ação pode ocorrer mais de uma vez. Cliques em botões são contados separadamente.</p>
    {actions.length ? <EventRows rows={actions} /> : <p>Nenhuma ação registrada neste recorte.</p>}
  </section>;
}

function SpecialReports({ report }: { report: BehaviorReport }) {
  const { filter, rows, blog, grok, range } = report;
  const steps = annual.filter(([key]) => filter.pagina === "all" || key === filter.pagina);
  const columns = filter.dispositivo === "all" ? ["mobile", "desktop"] : [filter.dispositivo];
  return <>
    {grok && <GrokInsights data={grok} />}
    {!grok && filter.pagina === "grok_offer" && <p role="status">O mapa específico do Grok está desativado neste ambiente.</p>}
    {blog && <section className={box} aria-labelledby="blog-radar-title">
      <h2 id="blog-radar-title">Blog → Radar</h2>
      <p>Cada leitura dos artigos acompanhados pode registrar um clique medido no Radar.</p>
      <div className={ui.scroll} tabIndex={0} role="region" aria-label="Leituras por artigo">
        <table><thead><tr>{["Artigo", "Primeiro registro", "Leituras medidas", "Com clique", "Taxa de clique"].map(s =>
          <th scope="col" key={s}>{s}</th>)}</tr></thead>
          <tbody>{blog.map(row => {
            const available = row.firstDay && row.firstDay <= range.end;
            return <tr key={row.label}><th scope="row">{row.label}</th><td>{date(row.firstDay)}</td>
              <td>{available ? format(row.views) : "Sem dados"}</td><td>{available ? format(row.clicks) : "Sem dados"}</td>
              <td>{available ? rate(row.clicks, row.views) : "Sem dados"}</td></tr>;
          })}</tbody></table>
      </div>
    </section>}
    {steps.length > 0 && <section className={box} aria-label="Jornada de compra anual">
      <h2>Jornada de compra anual</h2>
      <p>Eventos independentes. O início do pagamento é medido no resumo. O clique na oferta não comprova o pagamento.</p>
      <div className={ui.scroll} role="region" aria-label="Etapas da assinatura" tabIndex={0}>
        <table><thead><tr><th scope="col">Etapa</th>{columns.map(d => <th key={d} scope="col">{devices[d]}</th>)}</tr></thead>
          <tbody>{steps.map(([page, event, target]) =>
            <tr key={target}><th scope="row">{targets[target]}</th>{columns.map(device => {
              const row = rows.find(r => r.page === page && r.event === event && r.target === target && r.device === device);
              return <td key={device}>{row ? format(Number(row.total)) : "Sem registro"}</td>;
            })}</tr>)}</tbody></table>
      </div>
      <div><Link data-ap-button="secondary" href="/admin/assinaturas">Consultar compradores e primeiro uso registrado</Link></div>
    </section>}
  </>;
}

export default async function BehaviorPage({ searchParams }: { searchParams: Promise<BehaviorParams> }) {
  const params = await searchParams;
  if (params.versao === "grok") {
    const period = params.periodo;
    return <GrokSalesPanel data={await getGrokSales(period==="7"?7:period==="90"?90:30)} />;
  }
  if (params.versao === "trafego" || Array.isArray(params.versao) && params.versao.includes("trafego")) return <TrafficPanel data={await getTrafficOverview(params)}/>;
  if (params.versao === "4") return <PagePanel data={await getPageOverview(params)}/>;
  if (params.versao === "3") return <ContentPanel data={await getContentOverview(params)}/>;
  if (params.versao === "2") return <PilotPanel result={await getPilotOverview(params)} />;
  const report = await getBehaviorOverview(params);
  const header = <AdminPageHeader title="Comportamento" description="Contagens agregadas após permissão, no horário de Brasília. Cada pessoa pode gerar várias ocorrências." />;
  if (report.state !== "ready") return <div className={styles.content + " " + ui.layout}>
    {header}<section className={box}>
      <p role="status">{report.state === "disabled" ? "Medição de uso desativada neste ambiente."
        : report.state === "invalid" ? "Confira os filtros. Para datas personalizadas, use dias completos dentro das últimas 90 datas."
          : "Não foi possível consultar as contagens agora."}</p>
      <div><Link href="/admin/comportamento" data-ap-button="secondary">Voltar ao painel geral</Link></div>
    </section>
  </div>;
  const { range, filter, insights, rows, firstByEvent, cta } = report;
  const waitlist = rows.reduce((sum, r) => r.event === "drop_signup_completed" ? sum + Number(r.total) : sum, 0);
  const firstWaitlist = firstByEvent.get("drop_signup_completed");
  const scopeKey = reportQuery({ ...filter, bloco: 1, busca: "", evento: "all" });
  return <div className={styles.content + " " + ui.layout}>
    {header}
    <section id="acoes" className={box} aria-labelledby="scope-heading">
      <h2 id="scope-heading">Seleção do painel</h2>
      <BehaviorFilters key={scopeKey} selection={filter} today={insights.today} />
      <div className={ui.line}><Link data-ap-button="secondary" prefetch={false} href="/admin/comportamento?versao=grok">Vendas do Grok Bot</Link><TrafficLink filter={filter} legacy={filter.pagina!=="all"}/></div>
      {process.env.APOGEE_PAGE_JOURNEYS_ENABLED==="true" && report.enabled.cta && <p role="status">A cobertura desta série mudou. Consulte Jornadas das demais páginas para os novos registros por tela.</p>}
      {report.content && <p role="status">As novas aberturas dos posts agora aparecem em Jornadas dos posts. Os dados anteriores continuam agrupados com os guias.</p>}
      {report.pilot && <p role="status">A coleta das páginas do piloto passou para a versão 2. Consulte Jornadas por página para ver os novos registros. O total desta versão tem cobertura parcial.</p>}
      <p className={ui.scope} role="status">{pages[filter.pagina] ?? "Todas as páginas"} · {devices[filter.dispositivo]} · {date(range.start)} a {date(range.end)}{range.partial ? " · Hoje é parcial" : " · Dias completos"}</p>
      <div className={ui.line}>
        <Link prefetch={false} data-ap-button="primary" href={"/admin/comportamento?" + pageQuery(filter,"all") + "#jornada"}>Jornadas das demais páginas</Link>
        <Link prefetch={false} data-ap-button="secondary" href={"/admin/comportamento?" + contentQuery(filter,"all") + "#acoes"}>Jornadas dos posts</Link>
        <Link prefetch={false} data-ap-button="secondary" href={"/admin/comportamento?" + pilotQuery(filter,
          pilotIds.find(id => pilotPages[id].legacy === filter.pagina) ?? "all") + "#acoes"}>Jornadas por página</Link>
        <a href="#eventos" data-ap-button="secondary">Buscar e exportar eventos</a>
        {cta && <a href="#leituras" data-ap-button="secondary">Ver seções e botões</a>}
      </div>
      <details><summary data-ap-disclosure="">Primeiro registro de cada indicador</summary>
        <p className={ui.hint}>Histórico disponível nas últimas 90 datas para a página e o dispositivo escolhidos. Sem registro não significa que a página não foi acessada.</p>
        <ul>{Object.entries(events).map(([event, label]) => <li key={event}>{label} · {date(firstByEvent.get(event))}</li>)}</ul>
      </details>
    </section>
    <section className={styles.metrics} aria-label="Uso agregado">
      {BEHAVIOR_METRICS.map(({ key, label, event }) => {
        const first = firstByEvent.get(event);
        return <MetricCard key={key} label={key === "views" && filter.pagina === "all" ? "Visualizações do site" : label}
          value={first && first <= range.end ? format(insights.totals[key]) : "-"}
          detail={first ? "Primeiro registro · " + date(first) : "Sem registro disponível"} />;
      })}
      {["all", "store"].includes(filter.pagina) && <MetricCard label="Cadastros de espera"
        value={firstWaitlist && firstWaitlist <= range.end ? format(waitlist) : "-"}
        detail="Inscrições distintas por peça com medição permitida" />}
    </section>
    <Categories report={report} />
    {cta && <CtaReport key={scopeKey} report={cta} />}
    <SpecialReports report={report} />
    <BehaviorInsightsPanel key={scopeKey} data={insights} />
    <BehaviorEvents key={reportQuery(filter)} report={report} />
  </div>;
}
