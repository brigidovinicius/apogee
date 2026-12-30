import { TrafficLink } from "./traffic-link";
import Link from "next/link";
import { modelIds,modelLabels,pageModels } from "@/lib/page-contract";
import { pageQuery,sourceMetrics,type PageOverview,type SourceKey } from "@/lib/admin/page-report";
import { devices,reportQuery } from "@/lib/admin/behavior-scope";
import { pilotQuery } from "@/lib/admin/pilot-report";
import { contentQuery } from "@/lib/admin/content-report";
import { AdminPageHeader,MetricCard,adminStyles as shared } from "./admin-ui";
import { BehaviorCoverage } from "./behavior-coverage";
import { BehaviorFilters } from "./behavior-filters";
import { Daily,Detail,Table } from "./pilot-panel";
import ui from "./behavior-report.module.css";

type Ready=Extract<PageOverview,{state:"ready"}>;
const box=shared.surface+" "+ui.block;
const path="/admin/comportamento?";
const date=(s:string)=>s.split("-").reverse().join("/");
const n=(v:number)=>v.toLocaleString("pt-BR");
const rate=(v:number,base:number)=>base && v<=base?(v/base).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1}):"Sem base";
const detailed=modelIds.filter(id=>!pageModels[id].minimal);
const labels=Object.fromEntries(Object.entries(modelLabels).sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")));

function Ranking({data}:{data:Ready}){
  const {report,hidden}=data;
  const rows=[...report.list].sort((a,b)=>b.views-a.views || a.id.localeCompare(b.id));
  return <section className={box} id="paginas">
    <h2>Comparação por página</h2>
    <p>Abra uma página para ver sua jornada. Em telas pequenas, deslize a tabela para ver as demais colunas. A taxa de ação usa leituras em foco. A taxa do objetivo usa leituras em que o controle principal apareceu ou foi acionado.</p>
    <Table title="Páginas por aberturas" columns={["Página","Aberturas","Em foco","Com ação","Taxa de ação","Objetivo","Exposições","Acionamentos","Taxa do objetivo"]}>
      {rows.map(row=>{
        const spec=pageModels[row.id];
        return <tr key={row.id}>
          <th scope="row"><Link prefetch={false} href={path+pageQuery(report.filter,row.id)+"#jornada"}>{row.label}</Link>
            <small>{row.id} · {spec.path}</small>{hidden.includes(row.id) && <small>Volume protegido</small>}</th>
          <td>{row.hasData?n(row.views):"-"}</td>
          {spec.minimal?<td colSpan={7}>Somente aberturas</td>:<>
            {row.hasData?<><td>{n(row.reading)}</td><td>{n(row.clicked)}</td><td>{rate(row.clicked,row.reading)}</td></>:<td colSpan={3}>Sem registros exibíveis</td>}
            <td>{spec.goal}</td>
            {row.hasData?<><td>{n(row.seen)}</td><td>{n(row.goal)}</td><td>{rate(row.goal,row.seen)}</td></>:<td colSpan={3}>Sem base</td>}
          </>}
        </tr>;
      })}
    </Table>
    <p className={ui.hint}>As taxas dos objetivos representam tarefas diferentes. Confira o volume de exposições e a evolução de cada página antes de decidir o que mudar.</p>
  </section>;
}

function Sources({data}:{data:Ready}){
  const {operations,report:{filter}}=data;
  const keys=(Object.keys(sourceMetrics) as SourceKey[]).filter(k=>filter.pagina==="all" || sourceMetrics[k][0]===filter.pagina);
  if(!keys.length)return null;
  return <section className={box}>
    <h2>Resultados confirmados na origem</h2>
    {!operations ? <p>{filter.dispositivo!=="all"?"Selecione todos os dispositivos para conferir os resultados operacionais.":"Consulta operacional desativada ou indisponível."}</p>:
      <><p>Totais independentes por data do registro. Podem incluir outras origens. Uma solicitação no navegador não comprova conclusão.</p>
        <Table title="Registros operacionais" columns={["Área","Registro","Total exibível"]}>
          {keys.map(key=><tr key={key}><th scope="row">{sourceMetrics[key][1]}</th><td>{sourceMetrics[key][2]}</td>
            <td>{operations[key]===undefined?"Sem base":n(operations[key])}</td></tr>)}
        </Table>
        <p className={ui.hint}>Apenas dias com cinco ou mais registros por indicador. Os resultados não são vinculados a aberturas e ficam fora do CSV de comportamento.</p></>}
  </section>;
}

export function PagePanel({data}:{data:PageOverview}){
  if(data.state!=="ready")return <div className={shared.content+" "+ui.layout}>
    <AdminPageHeader title="Jornadas das demais páginas" description="Site e área de membros"/>
    <section className={box}><p role="status">{data.state==="disabled"?"A coleta e a consulta destas páginas estão desativadas neste ambiente.":
      data.state==="invalid"?"Confira a página e as datas selecionadas.":"Não foi possível consultar as jornadas agora."}</p>
      <div><Link data-ap-button="secondary" href="/admin/comportamento">Voltar ao painel</Link></div>
    </section>
  </div>;
  const {report,active,hidden}=data;
  const {range,filter,count:c}=report;
  const spec=pageModels[filter.pagina];
  const measured=report.rows.length>0;
  const hasDetail=report.list.some(row=>row.hasData && !pageModels[row.id].minimal);
  const byPage=pageQuery(filter);
  return <div id="jornada" className={shared.content+" "+ui.layout}>
    <AdminPageHeader title={spec?.label ?? "Jornadas das demais páginas"} eyebrow="Comportamento · Site e membros"
      description={spec ? filter.pagina+" · "+spec.path : n(detailed.length)+" páginas detalhadas e "+n(modelIds.length-detailed.length)+" com medição de abertura. As jornadas do piloto e dos posts continuam separadas."}/>
    <section className={box}>
      <h2>{spec?"Período e dispositivo":"Visão geral"}</h2>
      <BehaviorFilters key={byPage} selection={filter} today={report.today} models={labels}/>
      <div className={ui.line}><TrafficLink filter={filter}/></div>
      <p role="status">{date(range.start)} a {date(range.end)} · {devices[filter.dispositivo]} · Brasília · {range.partial?"Hoje é parcial":"Dias completos"}</p>
      {!active && <p>Coleta desligada. Apenas histórico disponível.</p>}
      {hidden.length>0 && <p role="status">Há recortes protegidos. Nas páginas de membros e de medição mínima, o painel e o CSV omitem dias com menos de cinco aberturas por página e dispositivo.</p>}
      {!measured && <p role="status">Sem registros exibíveis no período. Isso não indica ausência de acessos.</p>}
      {spec?.path.includes("[") && <p>Os dados reúnem todas as ocorrências deste modelo de página, sem identificar o conteúdo individual.</p>}
      <nav className={ui.line} aria-label="Relatórios de jornada">
        {spec?<Link prefetch={false} data-ap-button="secondary" href={path+pageQuery(filter,"all")+"#paginas"}>Comparar páginas</Link>:<>
          <a data-ap-button="primary" href="#paginas">Ver páginas</a>
          <Link prefetch={false} data-ap-button="secondary" href={path+pilotQuery(filter,"all")+"#acoes"}>Páginas do piloto</Link>
          <Link prefetch={false} data-ap-button="secondary" href={path+contentQuery(filter,"all")+"#acoes"}>Jornadas dos posts</Link>
        </>}
        <Link prefetch={false} data-ap-button="secondary" href={path+reportQuery({...filter,pagina:"all"})+"#acoes"}>Painel geral</Link>
        {measured && <a data-ap-button="secondary" download href={"/api/admin/comportamento/exportar?"+byPage}>{spec?"Exportar detalhes em CSV":"Exportar indicadores em CSV"}</a>}
      </nav>
    </section>
    <section className={shared.metrics} aria-label="Indicadores do período">
      <MetricCard label="Aberturas" value={measured?n(c("view")):"-"} detail="Com permissão para medir"/>
      {!spec?.minimal && <>
        <MetricCard label="Leituras em foco" value={hasDetail?n(c("reading")):"-"} detail={spec?"Página visível e em foco":"Somente páginas detalhadas"}/>
        <MetricCard label="Leituras com ação" value={hasDetail?n(c("any_click")):"-"} detail={rate(c("any_click"),c("reading"))}/>
        {spec?<MetricCard label="Taxa do objetivo" value={rate(c("goal"),c("goal_seen"))} detail={spec.goal}/>:
          <MetricCard label="Páginas com registros" value={n(report.list.filter(r=>r.hasData).length)+" de "+n(modelIds.length)} detail="Com dados exibíveis"/>}
      </>}
    </section>
    {spec?<Detail report={report} models/>:<Ranking data={data}/>}
    {filter.pagina==="P068" && <section className={box} id="aulas"><h2>Pedidos de abertura das aulas</h2>
      <p>Os dois documentos abrem fora da página. Um clique não comprova acesso nem conclusão.</p>
      <Table title="Abrir documentos da Trilha" columns={["Aula","Exposições","Cliques"]}>
        {Object.entries({"material.invoice":"Nota fiscal","material.team":"Equipe IA"}).map(([key,label])=>
          <tr key={key}><th scope="row">{label}</th><td>{hasDetail?n(c("exposure",key)):"-"}</td><td>{hasDetail?n(c("click",key)):"-"}</td></tr>)}
      </Table>
    </section>}
    <Daily report={report}/>
    <Sources data={data}/>
    <section className={box}><h2>Cobertura e interpretação</h2>
      <p>Uma pessoa pode abrir a página várias vezes. Os marcos de atenção, as ações e os finais são contagens agregadas. As aberturas mínimas não entram nas taxas de ação. O dia do recebimento pode variar entre etapas da mesma leitura.</p>
      <p>As séries antigas permanecem agrupadas. Um traço indica falta de base exibível. Não some versões nem atribua resultados operacionais a um clique.</p>
      <BehaviorCoverage filter={{...filter,pagina:"all"}}/>
    </section>
  </div>;
}
