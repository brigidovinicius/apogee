import Link from "next/link";
import { devices, pages, reportQuery } from "@/lib/admin/behavior-scope";
import { pilotQuery } from "@/lib/admin/pilot-report";
import { contentQuery } from "@/lib/admin/content-report";
import { pageQuery } from "@/lib/admin/page-report";
import { pilotPages } from "@/lib/pilot-contract";
import { contentPages } from "@/lib/content-contract";
import { pageModels } from "@/lib/page-contract";
import { trafficKinds,trafficLabels } from "@/lib/traffic";
import type { TrafficOverview } from "@/lib/admin/traffic";
import { metrics, summarizeTraffic, trafficPages, trafficQuery, type Counts, type Metric } from "@/lib/admin/traffic-report";
import { AdminPageHeader,adminStyles as shared } from "./admin-ui";
import { BehaviorFilters } from "./behavior-filters";
import { Table } from "./pilot-panel";
import ui from "./behavior-report.module.css";

const box=shared.surface+" "+ui.block;
const path="/admin/comportamento?";
const date=(s:string)=>s.split("-").reverse().join("/");
const n=(v?:number)=>v===undefined?"-":v.toLocaleString("pt-BR");
const columns=trafficKinds.map(k=>trafficLabels[k]);
function Cells({values}:{values:Counts}){
  return <>{trafficKinds.map(k=><td key={k}>{n(values[k])}</td>)}</>;
}

export function TrafficPanel({data}:{data:TrafficOverview}){
  if(data.state!=="ready")return <div className={shared.content+" "+ui.layout}>
    <AdminPageHeader title="Humanos e bots" description="Classificação do tráfego medido"/>
    <section className={box}>
      <p role="status">{data.state==="invalid"?"Confira a página, o post e as datas selecionadas.":data.state==="disabled"?
        "A classificação está desativada neste ambiente.":"Não foi possível consultar o tráfego agora."}</p>
      <div><Link href="/admin/comportamento" data-ap-button="secondary">Voltar ao painel</Link></div>
    </section>
  </div>;
  const {range,filter,today,title,masked,rows,first}=data;
  const {pagina:id,item,legacy,metric}=filter;
  const labels:Record<string,string>=legacy?pages:item?{P004:trafficPages.P004,P035:trafficPages.P035}:trafficPages;
  const options=Object.fromEntries(Object.entries(metrics).filter(([key])=>
    legacy?!["goals","answers"].includes(key):key!=="registered"));
  const query=trafficQuery(filter,legacy,item,metric);
  const compare=(page:string)=>path+trafficQuery(filter,legacy,item,metric,page)+"#trafego";
  const {totals,byPage,details}=summarizeTraffic(rows,filter);
  const back=legacy?reportQuery(filter):item || contentPages[id]?contentQuery(filter,id,item):
    pilotPages[id]?pilotQuery(filter):pageModels[id]?pageQuery(filter):reportQuery(filter);
  return <div className={shared.content+" "+ui.layout}>
    <AdminPageHeader title="Humanos e bots" eyebrow="Comportamento"
      description={title || (id==="all" ? (legacy?"Categorias anteriores · v1":"Site, área de membros e Blog · v2 a v4"):labels[id])}/>
    <section className={box} id="trafego">
      <h2>{title ? (id==="all"?"Dois canais do Blog":labels[id]) : "Tráfego por classificação"}</h2>
      <BehaviorFilters key={query} selection={filter} today={today} traffic={{labels,metric,item,legacy,metrics:options}}/>
      <p role="status">{date(range.start)} a {date(range.end)} · Brasília · {devices[filter.dispositivo]} · {range.partial?"Hoje é parcial":"Dias completos"}</p>
      <div className={ui.line}>
        {id!=="all" && <Link href={compare("all")} prefetch={false} data-ap-button="secondary">{item?"Comparar canais":"Comparar páginas"}</Link>}
        <Link href={path+back} prefetch={false} data-ap-button="secondary">{id==="all" && !item?"Voltar ao painel":"Voltar à jornada"}</Link>
        {item ? <Link href={path+trafficQuery(filter,false,"",metric,"all")} data-ap-button="secondary">Todas as páginas</Link> :
          <Link href={path+trafficQuery(filter,!legacy,"","views","all")} prefetch={false} data-ap-button="secondary">{legacy?"Ver jornadas atuais":"Ver categorias anteriores"}</Link>}
        {!!rows.length && <a download data-ap-button="secondary" href={"/api/admin/comportamento/exportar?"+query}>Exportar eventos em CSV</a>}
      </div>
      <p className={ui.hint}>Uma abertura pode ocorrer várias vezes pela mesma pessoa. A classificação é uma estimativa sobre a navegação com consentimento. Testes identificados ficam fora dos totais principais.</p>
      {masked && <p role="status">Parte dos dados está protegida por baixo volume. O painel e o CSV omitem os mesmos recortes.</p>}
      {first && first>range.start && <p>O primeiro registro exibível do período é de {date(first)}. As datas anteriores ficam sem classificação.</p>}
      {!rows.length && <p role="status">Sem registros exibíveis neste período. O histórico anterior à ativação não foi reclassificado.</p>}
    </section>
    {!!rows.length && <section className={box}>
      <h2>Comparação por indicador</h2>
      <Table title="Indicadores por classificação" columns={["Indicador",...columns]}>
        {(Object.keys(options) as Metric[]).map(k=><tr key={k}>
          <th scope="row">{metrics[k]}</th><Cells values={totals[k]??{}}/>
        </tr>)}
      </Table>
      <p className={ui.hint}>O traço indica ausência de contagem exibível. {legacy?
        "Acionamentos contam os botões da série CTA. Ações registradas e mapas específicos podem observar o mesmo gesto.":
        "Acionamentos incluem repetições. Cada leitura com ação conta uma vez. Os objetivos variam por página."} Navegação indica intenção de saída.</p>
    </section>}
    {id==="all" && <section className={box}>
      <h2>{metrics[metric]} por página</h2>
      <p>Abra uma página para comparar cada destino, controle e ação. A seleção de indicador ordena esta tabela.</p>
      <Table title="Classificação por página" columns={["Página",...columns]}>
        {[...byPage,...Object.keys(labels).filter(key=>!byPage.some(([code])=>code===key)).map(key=>[key,{}] as [string,Counts])].map(([key,values])=>
          <tr key={key}><th scope="row"><Link prefetch={false} href={compare(key)}>{labels[key]}</Link></th><Cells values={values}/></tr>)}
      </Table>
    </section>}
    {id!=="all" && !!details.length && <section className={box}>
      <h2>Eventos da página</h2>
      <Table title="Eventos e posições por classificação" columns={["Evento","Controle ou destino",...columns]}>
        {details.map(({event,action,target,counts},i)=><tr key={i}>
          <th scope="row">{event}</th><td>{action}<small>{target}</small></td><Cells values={counts}/>
        </tr>)}
      </Table>
    </section>}
    <section className={box}>
      <h2>Como interpretar</h2>
      <p><strong>Humano provável</strong> exige sinais de navegador, foco e interação recente. Uma leitura silenciosa pode ficar inconclusiva. Não usamos tempo de tela ou falta de cliques como prova de automação.</p>
      <p><strong>Automação identificada</strong> inclui robôs declarados e navegadores que informam controle automatizado. <strong>Automação suspeita</strong> inclui ferramentas de script e navegadores sem interface identificáveis.</p>
      <p>Os sinais podem ser imitados. Em páginas detalhadas, esperamos até 15 segundos por sinais de interação. A classificação fica fixa no primeiro envio, que pode ocorrer antes desse prazo. Sem permissão ou execução do rastreador, a visita não aparece aqui. As séries anteriores podem se sobrepor às jornadas atuais.</p>
    </section>
  </div>;
}
