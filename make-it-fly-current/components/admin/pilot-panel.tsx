import { TrafficLink } from "./traffic-link";
import { calendarResults, otherControls } from "@/lib/journey-actions";
import { modelPlaces, pageModels } from "@/lib/page-contract";
import { articlePlaces,contentPages } from "@/lib/content-contract";
import Link from "next/link";
import type { ReactNode } from "react";
import { pilotPages } from "@/lib/pilot-contract";
import type { PilotOverview, Operations } from "@/lib/admin/pilot";
import { pilotLabels, pilotQuery, places, type PilotReport } from "@/lib/admin/pilot-report";
import { devices, reportQuery } from "@/lib/admin/behavior-scope";
import { BehaviorFilters } from "./behavior-filters";
import { AdminPageHeader, MetricCard, adminStyles as shared } from "./admin-ui";
import ui from "./behavior-report.module.css";
import styles from "./pilot-panel.module.css";

const box = shared.surface + " " + ui.block;
const n = (v:number) => v.toLocaleString("pt-BR");
const date = (d?:string) => d ? d.split("-").reverse().join("/") : "Sem registro";
const rate = (part:number, base:number) => !base || part > base ? "Sem base" :
  (part/base).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1});
const path = "/admin/comportamento?";
export function Table({ title, columns, children }: { title:string; columns:string[]; children:ReactNode }) {
  return <div className={ui.scroll} role="region" aria-label={title} tabIndex={0}>
    <table><thead><tr>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{children}</tbody></table>
  </div>;
}
function Bar({ value, total }: {value:number; total:number}) {
  return <span className={styles.bar}>{rate(value,total)}
    {total > 0 && value <= total && <meter aria-hidden="true" min={0} max={total} value={value} />}
  </span>;
}
function Summary({ report }: {report:PilotReport}) {
  return <section className={box}>
    <h2>Jornadas do piloto</h2>
    <p>Abra uma página para ver origens, seções, posições dos botões e saídas. Cada objetivo usa a própria base de exposição.</p>
    <Table title="Jornadas por página" columns={["Página","Aberturas","Em foco","Objetivo","Exposições","Ações no objetivo","Taxa"]}>
      {report.list.map(r => {
        const spec = pilotPages[r.id], recovery = r.id === "P045";
        return <tr key={r.id}>
          <th scope="row"><Link prefetch={false} href={path+pilotQuery(report.filter,r.id)+"#acoes"}>{r.label}</Link>
            <small>{spec.minimal ? "Medição mínima" : "Detalhada"}</small></th>
          <td>{r.hasData ? n(r.views) : "-"}</td><td>{r.hasData && !spec.minimal ? n(r.reading) : "-"}</td>
          <td>{spec.goal}</td><td>{r.hasData && !recovery ? n(r.seen) : "-"}</td>
          <td>{r.hasData ? n(r.goal) : "-"}</td>
          <td>{recovery ? "Não se aplica" : <Bar value={r.goal} total={r.seen} />}</td>
        </tr>;
      })}
    </Table>
    <p className={ui.hint}>Cada leitura entra uma vez no objetivo da página, mesmo ao usar várias posições. Entrada, cadastro e recuperação têm somente etapas permitidas. O traço indica ausência de registros ou indicador não aplicável.</p>
  </section>;
}
export function Detail({ report,content=false,models=false }: {report:PilotReport;content?:boolean;models?:boolean}) {
  const {count:c,list:[first]} = report;
  // Both Blog screens use identical actions and sections, with independent daily counters.
  const row=content && report.list.length>1 ? {...first, hasData:report.rows.length>0,
    views:c("view"),reading:c("reading"),goal:c("goal"),seen:c("goal_seen"),clicked:c("any_click"),
    comparison:report.combinedComparison} : first;
  const spec = models ? pageModels[row.id] : content ? contentPages[row.id] : pilotPages[row.id];
  const onlyOpening=row.id==="P045" || (models && spec.minimal);
  const finish=content && contentPages[row.id].finish;
  const labels=models ? modelPlaces : content ? articlePlaces : places;
  if (!row.hasData) return <section className={box}><h2>{spec.goal}</h2>
    <p>{models ? "Sem eventos exibíveis no recorte." : "Sem eventos no recorte."} Não é possível avaliar o desempenho desta página.</p></section>;
  const prior = row.comparison;
  const targets = (event:"arrival"|"navigation") => Object.entries(labels)
    .map(([id,name]) => ({id,name,value:c(event,id)})).filter(r=>r.value).sort((a,b)=>b.value-a.value);
  const signals = Object.entries(spec.signals);
  const actions = Object.entries(spec.actions).filter(([key])=>c("exposure",key) || c("click",key) || c("repeat",key));
  const others = Object.entries(otherControls).filter(([key])=>c("click",key) || c("repeat",key));
  const results = Object.entries(calendarResults).filter(([key])=>c("result",key));
  const quiet = c("quiet"), last = c("last");
  return <>
    <section className={box} id="objetivo">
      <h2>{spec.goal}</h2>
      {onlyOpening ? <p>Somente a abertura da tela é medida. {row.id==="P045" && "O resultado da recuperação permanece privado."}</p> :
        <p className={styles.goal}><strong>{rate(row.goal,row.seen)}</strong>
          {n(row.goal)} {finish ? "chegadas ao final" : "acionamentos"} em {n(row.seen)} {finish ? "leituras em foco" : spec.minimal ? "aberturas elegíveis" : "leituras com exposição ao objetivo"}</p>}
      {!onlyOpening && <p className={ui.hint}>{report.range.partial
        ? "Escolha dias completos para comparar o objetivo com o período anterior."
        : !prior ? "Comparação indisponível. Os dois períodos precisam ter aberturas registradas todos os dias."
        : <>Período anterior, de {date(prior.start)} a {date(prior.end)} · {n(prior.goal)} de {n(prior.seen)} ({rate(prior.goal,prior.seen)}).
          {Math.min(row.seen,prior.seen) < 30 && " Poucas exposições. Priorize as contagens."}</>}</p>}
      {spec.minimal && !onlyOpening && <p>Somente etapas do formulário. Sem valores preenchidos, mapas de clique, origem ou rolagem.</p>}
      {["P010","P027"].includes(row.id) && <p><strong>{n(row.attempts)} {row.attempts===1 ? "tentativa" : "tentativas"} de checkout</strong> por envio válido {row.id === "P010" ? "na oferta" : "no resumo"}. Uma leitura pode conter mais de uma tentativa. O envio não comprova a criação de uma sessão nem a aprovação do pagamento.</p>}
      {row.id==="P024" && <p>O link da compra avulsa indica intenção. A confirmação depende do serviço de pagamento.</p>}
      {row.id === "P042" && <p>Selecionar a primeira aula ou iniciar o primeiro vídeo conta uma vez para o objetivo. Retomar a trilha e baixar materiais são ações separadas.</p>}
      {signals.length > 0 && <dl className={styles.pairs}>{signals.map(([key,label])=>
        <div key={key}><dt>{label}</dt><dd>{n(c("signal",key))}</dd></div>)}</dl>}
      {!spec.minimal && <div className={ui.line}>
        <a data-ap-button="secondary" href="#secoes">Seções e saídas</a>
        <a data-ap-button="secondary" href="#posicoes">Botões por posição</a>
        <a data-ap-button="secondary" href="#serie">Evolução diária</a>
      </div>}
    </section>
    {!spec.minimal && <>
      <section className={box}>
        <h2>De onde vieram e para onde tentaram ir</h2>
        <div className={styles.split}>{(["arrival","navigation"] as const).map(event =>
          <div key={event}><h3>{event === "arrival" ? "Chegadas à página" : "Cliques de saída"}</h3>
            {!targets(event).length ? <p>Sem registros.</p> : <dl className={styles.pairs}>{targets(event).map(r=>
              <div key={r.id}><dt>{models && pageModels[r.id] ? <Link prefetch={false} href={path+"versao=4&"+reportQuery({...report.filter,pagina:r.id})+"#jornada"}>{r.name}</Link> : pilotLabels[r.id] ? <Link prefetch={false} href={path+pilotQuery(report.filter,r.id)+"#acoes"}>{r.name}</Link> : r.name}</dt>
                <dd>{n(r.value)}</dd></div>)}</dl>}
          </div>)}</div>
        <p className={ui.hint}>Uma origem interna exige mudança de página observada na mesma aba. Aberturas diretas e novas abas ficam sem origem conhecida. Cliques de saída contam uma vez por destino na leitura e não garantem a chegada.</p>
      </section>
      <section className={box}>
        <h2>Atenção na página</h2>
        <div className={styles.split}>{(["focus","depth"] as const).map(event=>{
          const time = event === "focus", base = time ? row.reading : c("scrollable");
          return <div key={event}><h3>{time ? "Tempo em foco" : "Profundidade"}</h3>
            <p>{n(base)} {time ? "leituras em foco" : "leituras com rolagem possível"}</p>
            <dl className={styles.pairs}>{(time ? ["15","30","60"] : ["25","50","75","100"]).map(v =>
              <div key={v}><dt>{v}{time ? " s" : "%"}</dt><dd>{n(c(event,v))} · {rate(c(event,v),base)}</dd></div>)}</dl>
          </div>;
        })}</div>
        <p className={ui.hint}>Os marcos são cumulativos. O tempo em segundo plano fica de fora.</p>
      </section>
      <section id="secoes" className={box}>
        <h2>Seções e saídas</h2>
        <p>{n(last)} finais conhecidos de {n(row.reading)} leituras ({rate(last,row.reading)}).
          {" "}{last <= row.reading ? n(row.reading-last)+" sem final conhecido." : "Há leituras encerradas fora do intervalo de abertura."}
          {" "}{n(quiet)} finais sem ação monitorada ({rate(quiet,last)} dos finais conhecidos).</p>
        <Table title="Seções na ordem da página" columns={["Seção","Presente","Viram","Alcance","Pausa de 5 s","Taxa de pausa","Última seção","Final sem ação monitorada"]}>
          {Object.entries(spec.sections).map(([key,[label]])=>{
            const present=c("present",key), seen=c("section",key), pauses=c("pause",key);
            if (!present && !seen && !pauses && !c("last",key) && !c("quiet",key))
              return <tr key={key}><th scope="row">{label}</th><td colSpan={7}>Sem registro da seção</td></tr>;
            return <tr key={key}><th scope="row">{label}</th><td>{n(present)}</td><td>{n(seen)}</td><td><Bar value={seen} total={row.reading}/></td>
              <td>{n(pauses)}</td><td>{rate(pauses,seen)}</td><td>{n(c("last",key))}</td><td>{n(c("quiet",key))}</td></tr>;
          })}
        </Table>
        <p className={ui.hint}>Presente significa que o componente existia na tela. Alcance divide as leituras com meio segundo de visibilidade pelas leituras em foco. Pausa exige cinco segundos seguidos na área de leitura. Uma saída pode ser avanço para a etapa seguinte. Uma seção opcional pode não ter aparecido.</p>
      </section>
      <section id="posicoes" className={box}>
        <h2>Botões e links por posição</h2>
        <p>{n(row.clicked)} de {n(row.reading)} leituras tiveram uma ação monitorada ({rate(row.clicked,row.reading)}). A soma de posições pode superar esse total.</p>
        {actions.length ? <Table title="Ações por posição" columns={["Posição","Controle","Exposições","Leituras com ação","Taxa","Repetições","Via interação"]}>
          {actions.map(([key,[label,,primary]]) => <tr key={key}>
            <th scope="row">{spec.sections[key.split(".")[0]]?.[0] ?? "Menu"}</th>
            <td>{label}{primary && <small>Objetivo principal</small>}</td><td>{n(c("exposure",key))}</td><td>{n(c("click",key))}</td>
            <td><Bar value={c("click",key)} total={c("exposure",key)} /></td><td>{n(c("repeat",key))}</td><td>{n(c("assisted",key))}</td>
          </tr>)}
        </Table> : <p>Nenhuma posição registrada.</p>}
        {others.length>0 && <>
          <h3>Outros controles da página</h3>
          <Table title="Ações sem posição específica" columns={["Controle","Leituras com ação","Repetições"]}>
            {others.map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{n(c("click",key))}</td><td>{n(c("repeat",key))}</td></tr>)}
          </Table>
          <p className={ui.hint}>Os controles sem posição específica são agrupados por tipo. Sem dados de exposição, não calculamos taxa.</p>
        </>}
        {results.length>0 && <>
          <h3>Respostas da agenda</h3>
          <dl className={styles.pairs}>{results.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{n(c("result",key))}</dd></div>)}</dl>
          <p className={ui.hint}>A resposta se refere ao pedido no cartão. O estado confirmado pode já existir. Uma saída antes da resposta pode impedir o registro.</p>
        </>}
        <p className={ui.hint}>A exposição exige metade do controle visível e o centro desobstruído. “Via interação” identifica a exposição inferida por uso rápido ou teclado. A taxa usa a primeira ação por posição em cada leitura. Repetições são ações adicionais na mesma posição, inclusive em outros cartões. A contagem de repetições e respostas começa com a atualização da medição. Um final sem ação monitorada não comprova abandono.</p>
      </section>
    </>}
  </>;
}
function Results({ data, page }: { data:Operations|null; page:string }) {
  const annual = ["all","P010","P027"].includes(page);
  const course = ["all","P024","P042"].includes(page);
  if (!annual && !course) return null;
  return <section className={box}>
    <h2>Resultados confirmados na origem</h2>
    {!data ? <p>Totais operacionais indisponíveis neste recorte. A consulta exige autorização de leitura e todos os dispositivos.</p> : <>
      <p>{data.mode === "test" ? "Ambiente de teste" : "Produção"} · Totais independentes, sem atribuição a uma página, dispositivo ou clique. Não some estes valores às ações do navegador.</p>
      {annual && <><h3>Assinatura anual</h3>
        <dl className={styles.pairs}>
          <div><dt>Sessões registradas para visitantes</dt><dd>{n(data.guestSessions)}</dd></div>
          <div><dt>Compras de visitantes vinculadas à conta</dt><dd>{n(data.claimed)}</dd></div>
          <div><dt>Faturas pagas sem revisão pendente</dt><dd>{n(data.annual)}</dd></div>
          <div><dt>Faturas reembolsadas</dt><dd>{n(data.refunded)}</dd></div>
        </dl>
        <p className={ui.hint}>Visitantes por data de criação da tentativa. Faturas pelo início do período, incluindo renovações. A origem disponível não separa as faturas da oferta e do resumo.</p></>}
      {course && <><h3>Curso avulso</h3><dl className={styles.pairs}>
        <div><dt>Compras pagas</dt><dd>{n(data.coursePaid)}</dd></div>
        <div><dt>Pagas e vinculadas à conta</dt><dd>{n(data.courseAssigned)}</dd></div>
        <div><dt>Reembolsadas</dt><dd>{n(data.courseRefunded)}</dd></div>
      </dl><p className={ui.hint}>Estado atual das compras registradas no período. Vínculo com a conta não comprova início de aula.</p></>}
    </>}
  </section>;
}

export function PilotPanel({result}: {result:PilotOverview}) {
  const back = <Link data-ap-button="secondary" href="/admin/comportamento">Voltar às categorias</Link>;
  if (result.state !== "ready") return <div className={shared.content+" "+ui.layout}>
    <AdminPageHeader title="Jornadas por página" description="Piloto de medição agregada" />
    <section className={box}><p role="status">{result.state === "disabled" ? "A série do piloto ainda não está disponível neste ambiente." :
      result.state === "invalid" ? "Confira a página e as datas do piloto." : "Não foi possível consultar as jornadas agora."}</p><div>{back}</div></section></div>;
  const {report,operations} = result;
  const {filter,range,count:c,list} = report;
  const spec = pilotPages[filter.pagina];
  const old = spec?.legacy ?? "all";
  const first = list.map(r=>r.first).filter((d):d is string=>!!d).sort()[0];
  return <div className={shared.content+" "+ui.layout}>
    <AdminPageHeader title={spec?.label ?? "Jornadas por página"} eyebrow="Comportamento · Piloto v2"
      description={spec ? filter.pagina+" · "+spec.path : "Sete páginas detalhadas e três de acesso com medição mínima. Totais agregados após permissão."} />
    <section id="acoes" className={box} aria-label="Seleção de jornada">
      <h2>{spec ? spec.label : "Visão geral"}</h2>
      <BehaviorFilters key={pilotQuery(filter)} selection={filter} today={report.today} pilot={pilotLabels} />
      <div className={ui.line}><TrafficLink filter={filter}/></div>
      <p role="status">{date(range.start)} a {date(range.end)} · {devices[filter.dispositivo]} · {range.partial ? "Hoje é parcial" : "Dias completos"} · Brasília</p>
      {(!result.active || (filter.pagina === "P024" && !result.grok)) && <p role="status">Coleta desativada. Os registros disponíveis são históricos.</p>}
      {!report.rows.length && <p role="status">Sem dados do piloto na seleção. Isso não indica ausência de acessos.</p>}
      <div className={ui.line}>
        {spec && <Link data-ap-button="secondary" href={path+pilotQuery(filter,"all")+"#acoes"}>Todas as jornadas</Link>}
        <Link data-ap-button="secondary" href={path+reportQuery({...filter,pagina:old})+"#acoes"}>{spec?.legacy ? "Ver categoria anterior" : "Voltar às categorias"}</Link>
        {!!report.rows.length && <a data-ap-button="secondary" download href={"/api/admin/comportamento/exportar?"+pilotQuery(filter)}>Exportar CSV do piloto</a>}
      </div>
    </section>
    <section className={shared.metrics} aria-label="Indicadores da seleção">
      <MetricCard label="Aberturas" value={report.rows.length ? n(c("view")) : "-"} detail={"Primeiro registro · "+date(first)} />
      {!spec?.minimal && <>
        <MetricCard label="Leituras em foco" value={report.rows.length ? n(c("reading")) : "-"} detail="Somente páginas detalhadas" />
        <MetricCard label="Leituras com ação" value={report.rows.length ? n(c("any_click")) : "-"} detail={c("reading") ? rate(c("any_click"),c("reading"))+" das leituras em foco" : "Sem base para a taxa"} />
      </>}
    </section>
    {spec ? <Detail report={report} /> : <Summary report={report} />}
    <Daily report={report} />
    <Results data={operations} page={filter.pagina} />
    <section className={box}><h2>Cobertura e versões</h2>
      <p>As aberturas anteriores e as do piloto são séries independentes no mesmo intervalo. A cobertura e as regras de medição podem mudar. Não some as versões nem interprete a diferença como crescimento.</p>
      <Table title="Séries separadas" columns={["Página","Categoria anterior","Aberturas v1","Aberturas v2","Primeiro registro v2"]}>
        {list.map(r=><tr key={r.id}><th scope="row">{r.label}</th><td>{pilotPages[r.id].legacy ?? "Sem equivalente"}</td>
          <td>{r.legacy === null ? "-" : n(r.legacy)}</td><td>{r.hasData ? n(r.views) : "-"}</td><td>{date(r.first)}</td></tr>)}
      </Table>
      <p className={ui.hint}>Aberturas podem se repetir. Os indicadores não descrevem visitantes únicos. Os eventos usam o dia do recebimento. Intervalos que cortam uma leitura podem ficar sem base compatível.</p>
    </section>
  </div>;
}

export function Daily({report,content=false}:{report:PilotReport;content?:boolean}){
  const {filter,range,count:c,dayRows,byDevice}=report;
  const spec=pageModels[filter.pagina] ?? (content ? contentPages[filter.pagina] : pilotPages[filter.pagina]);
  const onlyOpening=spec?.minimal || (!spec && !!pageModels[report.list[0]?.id] &&
    !report.list.some(row=>row.hasData && !pageModels[row.id].minimal));
  const maximum=Math.max(1,...dayRows.map(d=>d.views));
  return <>
    {!!report.rows.length && <section className={box} id="serie">
      <h2>Evolução diária</h2>
      <p>Aberturas por dia · máximo de {n(c("view") ? maximum : 0)} no período · {dayRows.filter(d=>d.hasData).length} de {range.days} dias com registros</p>
      <div className={styles.chart} aria-hidden="true">{dayRows.map(d=><div key={d.day}
        data-missing={!d.hasData || undefined} title={date(d.day)+" · "+(d.hasData ? n(d.views) : "Sem registro")}>
        <span style={{height:100*d.views/maximum+"%"}} /></div>)}</div>
      <div className={styles.axis}><span>{date(range.start)}</span><span>{date(range.end)}</span></div>
      <Table title="Dispositivos" columns={onlyOpening ? ["Dispositivo","Aberturas"] : ["Dispositivo","Aberturas","Em foco","Com ação","Taxa"]}>
        {byDevice.map(r=><tr key={r.device}><th scope="row">{devices[r.device]}</th>
          {r.hasData ? <><td>{n(r.views)}</td>{!onlyOpening && <><td>{n(r.reading)}</td><td>{n(r.clicked)}</td><td>{rate(r.clicked,r.reading)}</td></>}</>
            : <td colSpan={onlyOpening ? 1:4}>Sem registro</td>}</tr>)}
      </Table>
      <details><summary data-ap-disclosure="">Valores por dia</summary>
        <Table title="Série diária" columns={onlyOpening ? ["Dia","Aberturas"] : ["Dia","Aberturas","Em foco","Com ação"]}>
          {dayRows.map(d=><tr key={d.day}><th scope="row">{date(d.day)}</th>
            {d.hasData ? <><td>{n(d.views)}</td>{!onlyOpening && <><td>{n(d.reading)}</td><td>{n(d.clicked)}</td></>}</> :
              <td colSpan={onlyOpening ? 1:3}>Sem registro</td>}</tr>)}
        </Table>
      </details>
    </section>}
  </>;
}
