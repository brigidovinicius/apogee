import { TrafficLink } from "./traffic-link";
import Link from "next/link";
import {contentLabels} from "@/lib/content-contract";
import {contentSize,contentQuery,type ContentOverview,type ItemTotal} from "@/lib/admin/content-report";
import {devices} from "@/lib/admin/behavior-scope";
import {AdminPageHeader,MetricCard,adminStyles as shared} from "./admin-ui";
import {BehaviorFilters} from "./behavior-filters";
import {Daily,Detail,Table} from "./pilot-panel";
import ui from "./behavior-report.module.css";

const box=shared.surface+" "+ui.block;
const n=(v:number)=>v.toLocaleString("pt-BR");
const rate=(v:number,total:number)=>total && v<=total ? (v/total).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1}) : "Sem base";
const date=(v:string)=>v.split("-").reverse().join("/");
const path="/admin/comportamento?";
type Counts=Pick<ItemTotal,"views"|"reading"|"clicked"|"seen"|"goal">;
function CountsCells({row}:{row:Counts}){
  const val=(v:number)=>row.views ? n(v) : "-";
  return <><td>{val(row.views)}</td><td>{val(row.reading)}</td><td>{val(row.goal)}</td>
    <td>{rate(row.goal,row.seen)}</td><td>{val(row.clicked)}</td><td>{rate(row.clicked,row.reading)}</td></>;
}
const columns=["Aberturas","Em foco","Chegadas ao final","Taxa de chegada","Com ação","Taxa de ação"];
type Ready=Extract<ContentOverview,{state:"ready"}>;
function Inventory({data}:{data:Ready}){
  const {items,filter,found,catalogued}=data;
  const id=filter.pagina;
  const pages=Math.max(1,Math.ceil(found/contentSize));
  const link=(block:number)=>path+contentQuery(filter,id,"",block,filter.busca)+"#catalogo";
  return <section id="catalogo" className={box}>
    <h2>Posts por número de aberturas</h2>
    <p>{n(catalogued)} {catalogued===1?"post publicado":"posts publicados"} · {n(found)} {found===1?"resultado":"resultados"}. Abra um título para ver a jornada desse post.</p>
    <p className={ui.hint}>A busca filtra apenas a lista. As duas taxas usam as leituras em foco como base.</p>
    <div className={ui.line}>
      {filter.busca && <Link data-ap-button="secondary" href={path+contentQuery(filter,id)+"#catalogo"}>Limpar busca</Link>}
      {found>0 && <a data-ap-button="secondary" download
        href={"/api/admin/comportamento/exportar?"+contentQuery(filter,id,"",1,filter.busca)+"&formato=posts"}>Exportar lista em CSV</a>}
    </div>
    {!items.length?<p role="status">Nenhum post nesta página da lista.</p>:
      <Table title="Posts por abertura" columns={["Post",...columns]}>
        {items.map(row=><tr key={row.code}>
          <th scope="row"><Link prefetch={false} href={path+contentQuery(filter,id,row.code,filter.bloco,filter.busca)+"#post"}>{row.title}</Link>
            <small>{row.code}{!row.active && " · Fora de publicação"}{row.protected ? " · Volume protegido" : !row.views && " · Sem registros"}</small>
          </th><CountsCells row={row}/>
        </tr>)}
      </Table>}
    {pages>1 || filter.bloco>1 ? <nav className={ui.line} aria-label="Páginas do catálogo">
      {filter.bloco>1 && <Link prefetch={false} data-ap-button="secondary" href={link(1)}>Primeira</Link>}
      {filter.bloco>1 && <Link prefetch={false} data-ap-button="secondary" href={link(filter.bloco-1)}>Anterior</Link>}
      <span>Página {n(filter.bloco)} de {n(pages)}</span>
      {filter.bloco<pages && <Link prefetch={false} data-ap-button="secondary" href={link(filter.bloco+1)}>Próxima</Link>}
      {filter.bloco<pages && <Link prefetch={false} data-ap-button="secondary" href={link(pages)}>Última</Link>}
    </nav>:null}
  </section>;
}

export function ContentPanel({data}:{data:ContentOverview}){
  const back=<Link data-ap-button="secondary" href="/admin/comportamento">Voltar às categorias</Link>;
  if(data.state!=="ready")return <div className={shared.content+" "+ui.layout}>
    <AdminPageHeader title="Jornadas dos posts" description="Blog público e área de membros" />
    <section className={box}><p role="status">{data.state==="invalid"?"Confira o código, a página e o intervalo escolhido.":
      data.state==="disabled"?"A medição por post ainda está desativada.":"A consulta de posts está indisponível."}</p><div>{back}</div></section></div>;
  const {filter,report,chosen}=data;
  const {range,count:c}=report;
  const {pagina:id,item}=filter;
  const title=chosen?.title ?? "Jornadas dos posts";
  const scope=contentQuery(filter,id,item);
  const channels:Record<string,string>={all:"Público e membros",...contentLabels};
  const measured=report.rows.length>0;
  const channelQuery=(page:string)=>path+contentQuery(filter,page,item,filter.bloco,filter.busca)+(chosen?"#post":"#acoes");
  return <div id="post" className={shared.content+" "+ui.layout}>
    <AdminPageHeader title={title} eyebrow="Comportamento · Blog"
      description={chosen ? [channels[id],chosen.code,chosen.active?"Publicado":"Fora de publicação"].join(" · "):
        "Compare os posts e abra cada título para ver onde a leitura avança e onde termina."}/>
    <section className={box} id="acoes">
      <h2>{chosen ? "Onde foi lido" : "Visão geral do Blog"}</h2>
      {chosen && <nav aria-label="Onde foi lido" className={ui.line}>
        {Object.entries(channels).map(([page,label])=><Link key={page} prefetch={false} aria-current={page===id?"page":undefined}
          data-ap-button={page===id?"primary":"secondary"} href={channelQuery(page)}>{label}</Link>)}
      </nav>}
      <BehaviorFilters key={scope+filter.busca} selection={filter} today={report.today}
        content={{labels:contentLabels,item,searchable:!chosen}}/>
      <div className={ui.line}><TrafficLink filter={filter} item={item}/></div>
      <p role="status">{date(range.start)} a {date(range.end)} · {devices[filter.dispositivo]} · {range.partial?"Hoje é parcial":"Dias completos"} · Brasília</p>
      {!data.active && <p>Coleta desativada. Somente histórico disponível.</p>}
      {data.protected && <p role="status">Há registros de baixo volume protegidos. Os totais e o CSV omitem os mesmos recortes.</p>}
      {!measured && <p role="status">Sem registros exibíveis neste intervalo. Isso não permite concluir que houve zero acessos.</p>}
      <div className={ui.line}>
        {item && <Link prefetch={false} href={path+contentQuery(filter,id,"",filter.bloco,filter.busca)+"#catalogo"} data-ap-button="secondary">Voltar à lista</Link>}
        {!chosen && back}
        {measured && <a data-ap-button="secondary" download href={"/api/admin/comportamento/exportar?"+scope}>
          {chosen?"Exportar detalhes em CSV":"Exportar resumo diário em CSV"}</a>}
      </div>
    </section>
    <section className={shared.metrics} aria-label="Indicadores de leitura">
      <MetricCard label="Aberturas" value={measured?n(c("view")):"-"} detail="Com permissão para medir"/>
      <MetricCard label="Leituras em foco" value={measured?n(c("reading")):"-"} detail={rate(c("reading"),c("view"))+" das aberturas"}/>
      <MetricCard label="Chegadas ao final" value={measured?n(c("goal")):"-"} detail={rate(c("goal"),c("goal_seen"))+" das leituras em foco"}/>
      <MetricCard label="Leituras com ação" value={measured?n(c("any_click")):"-"} detail={rate(c("any_click"),c("reading"))+" das leituras em foco"}/>
    </section>
    {id==="all" && <section className={box}>
      <h2>{chosen?"Leituras por área":"Onde os posts foram lidos"}</h2>
      <Table title="Por área do Blog" columns={["Área",...columns]}>
        {report.list.map(row=><tr key={row.id}><th scope="row">{chosen ? row.label : <Link prefetch={false} href={channelQuery(row.id)}>{row.label}</Link>}</th>
          <CountsCells row={row}/></tr>)}
      </Table>
    </section>}
    {chosen ? <Detail report={report} content/> : <Inventory data={data}/>}
    <Daily report={report} content/>
    <section className={box}><h2>Como ler estes números</h2>
      <p>Chegar ao final significa que o bloco final ficou visível por meio segundo. Isso não comprova a leitura de todo o texto. Uma ação é o uso de um botão ou link medido no post.</p>
      <p>Os totais e o CSV incluem apenas recortes com cinco ou mais aberturas por post, área, dia e dispositivo. Um traço indica ausência de registros exibíveis. Cada ação usa o dia em que foi recebida. Uma leitura pode atravessar a meia-noite.</p>
      <p>Uma pessoa pode abrir várias vezes o mesmo post. Não some estes resultados à série agrupada anterior. O histórico dessa série não permite reconstruir a jornada por post.</p>
    </section>
  </div>;
}
