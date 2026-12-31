import Link from "next/link";
import type { GrokSales } from "@/lib/admin/grok-sales";
import { metaParams } from "@/lib/grok-campaign";
import { AdminPageHeader, MetricCard, adminStyles as styles } from "./admin-ui";
import ui from "./behavior-report.module.css";

const box=styles.surface+" "+ui.block;
const money=(cents:number)=> (cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const count=(value:number)=>value.toLocaleString("pt-BR");
const medium=(v:string|null)=>v==="mobile"?"Celular":v==="desktop"?"Computador":"—";

export function GrokSalesPanel({data}:{data:GrokSales|null}){
  const head=<AdminPageHeader title="Vendas do Grok Bot" description="Oferta avulsa • Horário de Brasília • Hoje é parcial." />;
  const back=<Link data-ap-button="secondary" href="/admin/comportamento">Voltar a Comportamento</Link>;
  if(!data)return <div className={styles.content}>{head}<p role="status">Dados de vendas indisponíveis. Tente novamente mais tarde.</p>{back}</div>;
  const {sales,recent,counts,days,sessions}=data;
  function hits(traffic:string,event:string,target:string){
    return counts.filter(r=>r.traffic===traffic && r.event===event && r.target===target).reduce((total,r)=>total+Number(r.total),0);
  }
  const sum=(key:"paid"|"assigned"|"revenue"|"refunded"|"disputed"|"meta"|"errors"|"stripe")=>sales.reduce((total,s)=>total+Number(s[key]),0);
  const assigned=sales.reduce((n,row)=>n+(row.ad?row.paid:0),0);
  return <div className={styles.content+" "+ui.layout}>
    {head}
    <div className={ui.line}>{back}{[7,30,90].map(n=><Link key={n} prefetch={false} aria-current={n===days?"page":undefined}
      data-ap-button={n===days?"primary":"secondary"} href={"/admin/comportamento?versao=grok&periodo="+n}>{n} dias</Link>)}</div>
    <section className={styles.metrics+" "+ui.grokMetrics} aria-label="Resultados">
      <MetricCard label="Visitas medidas" value={count(hits("human","view","page"))} detail="Público provável com permissão" />
      <MetricCard label="Cliques em comprar" value={count(hits("human","click","offer.buy"))} detail="Público provável com permissão" />
      <MetricCard label="Checkouts na Stripe" value={sessions?count(sessions.total)+(sessions.partial?"+":""):"Indisponível"} detail="Sessões do link, inclusive reaberturas" />
      <MetricCard label="Compras pagas" value={count(sum("paid"))} detail={count(assigned)+" com anúncio • "+count(sum("paid")-assigned)+" sem atribuição"}/>
      <MetricCard label="Receita confirmada" value={money(sum("revenue"))} detail="Exclui estornos e disputas. Antes das taxas."/>
      <MetricCard label="Acessos vinculados" value={count(sum("assigned"))} detail="Compras pagas associadas a uma conta"/>
    </section>
    <section className={box}><h2>Compras por anúncio</h2>
      <p>{data.live?"Produção":"Ambiente de testes"} • {sum("refunded")} estornos • {sum("disputed")} disputas • {sum("stripe")} sessões com metadados • {sum("meta")} eventos aceitos pela Meta</p>
      <p role="status">{data.meta?"API de Conversões configurada.":"Envio à Meta inativo. A atribuição na Stripe funciona separadamente."} {sum("errors")>0 && sum("errors")+" vendas com falha de sincronização."}</p>
      {sales.length?<div className={ui.scroll} tabIndex={0} role="region" aria-label="Totais por origem"><table>
        <thead><tr>{["Anúncio","Origem","Campanha","Conjunto","Aparelho","Pagas","Receita","Meta"].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{sales.map(r=><tr key={[r.source,r.campaign,r.adset,r.ad,r.device].join("-")}><th scope="row">{r.ad??"Sem atribuição"}</th>
          <td>{r.source??"—"}</td><td>{r.campaign??"—"}</td><td>{r.adset??"—"}</td><td>{medium(r.device)}</td>
          <td>{count(r.paid)}</td><td>{money(Number(r.revenue))}</td><td>{count(r.meta)}</td></tr>)}</tbody>
      </table></div>:<p>Nenhuma compra registrada neste período.</p>}
      <p className={ui.hint}>A origem vem dos parâmetros informados na visita e da autorização no checkout. Compras sem permissão, sem marcação válida ou fora da janela aparecem sem atribuição. A Meta aplica as próprias regras de crédito.</p>
      {recent.length>0 && <><h3>Últimos 50 pagamentos</h3><div className={ui.scroll} tabIndex={0} role="region" aria-label="Pagamentos do curso"><table>
        <thead><tr>{["Data","Situação","Anúncio","Stripe","Meta"].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{recent.map(r=><tr key={r.payment_intent_id}><th scope="row">{r.day}</th>
          <td>{r.status==="paid"?"Pago":r.status==="refunded"?"Estornado":"Em disputa"}</td><td>{r.ad??"Sem atribuição"}</td>
          <td><a data-ap-button="secondary" href={"https://dashboard.stripe.com/"+(data.live?"":"test/")+"payments/"+encodeURIComponent(r.payment_intent_id)} target="_blank" rel="noreferrer">Ver pagamento</a>{r.ad && !r.stripe && " Sem metadados"}</td>
          <td>{r.meta?"Aceito":r.last_error==="both" || r.last_error==="meta"?"Erro":"Sem envio"}</td></tr>)}</tbody>
      </table></div></>}
    </section>
    <section className={box}><h2>Visitas e cliques</h2>
      <div className={ui.scroll} tabIndex={0} role="region" aria-label="Cliques por tipo de tráfego"><table>
        <thead><tr>{["Etapa","Humano provável","Inconclusivo","Automação e suspeita","Interno"].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{[["Visita","page"],["Preço no topo","opening.offer"],["Ver oferta no menu","menu.offer"],["Testar conversa","demo.start"],["Após simulação","demo.offer"],["Voltar da FAQ","faq.offer"],["Comprar","offer.buy"]].map(([label,target])=>{
          const hit=(traffic:string)=>hits(traffic,target==="page"?"view":"click",target);
          return <tr key={target}><th scope="row">{label}</th><td>{hit("human")}</td><td>{hit("unknown")}</td><td>{hit("bot")+hit("suspect")}</td><td>{hit("internal")}</td></tr>;
        })}</tbody>
      </table></div>
      <p className={ui.hint}>Cada botão conta uma vez por visualização autorizada. A medição pode começar no meio da visita. As sessões e vendas vêm de bases independentes. Não divida o total de vendas pelas visitas medidas.</p>
      <h3>Parâmetros para os anúncios da Meta</h3><p>Use este texto no campo “Parâmetros de URL” do anúncio. Na sessão de checkout da Stripe, procure o campo <code>grok_anuncio</code> em Metadados.</p>
      <p dir="ltr"><code>{metaParams}</code></p>
    </section>
  </div>;
}
