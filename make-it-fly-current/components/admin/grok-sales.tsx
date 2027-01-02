import Link from "next/link";
import type { GrokSales } from "@/lib/admin/grok-sales";
import { grokStages, saleVariant, grokVariants, metaParams } from "@/lib/grok-campaign";
import { AdminPageHeader, MetricCard, adminStyles as styles } from "./admin-ui";
import ui from "./behavior-report.module.css";

const steps = [
  ["Visita","view","page"],["15 segundos em foco","focus","15"],["1 minuto em foco","focus","60"],
  ["Metade da página","depth","50"],["Fim da página","depth","100"],
  ["Oferta no menu","click","menu.offer"],
  ["Demonstração no menu","click","menu.demo"],["Curso no menu","click","menu.contents"],["Dúvidas no menu","click","menu.faq"],
  ["Demonstração vista","section","demo"],["Testar conversa","click","demo.start"],
  ["Encontrar horário","click","demo.agenda"],["Preparar publicação","click","demo.facebook"],
  ["Comparar almoço","click","demo.ifood"],["Planejar corrida","click","demo.uber"],["Ajustar intervalo","click","demo.interval"],
  ["Trocar de agente pelo avatar","click","demo.avatar"],["Exemplo da Rosa visto","section","about"],
  ["Oferta na demonstração","click","demo.offer"],["Módulos vistos","section","contents"],
  ["Preço visto","section","offer"],["Dúvidas vistas","section","faq"],
  ["Equipe pronta ou montada pelo aluno","click","faq.delivery"],["Custos extras","click","faq.cost"],
  ["Planos do Grok","click","faq.pricing"],["Videoaulas","click","faq.video"],
  ["Programação","click","faq.coding"],["Assinatura anual","click","faq.membership"],
  ["Como acessar","click","faq.access"],["Oferta nas dúvidas","click","faq.offer"],
  ["Conhecer a ferramenta","click","faq.tool"],["Abrir referência","click","demo.reference"],
  ["Comprar","click","offer.buy"],["Comprar novamente na mesma visita","repeat","offer.buy"],
  ["Última seção vista · demonstração","last","demo"],["Última seção vista · módulos","last","contents"],
  ["Última seção vista · exemplo da Rosa","last","about"],["Última seção vista · preço","last","offer"],["Última seção vista · dúvidas","last","faq"],
];
const box=styles.surface+" "+ui.block;
const money=(cents:number)=> (cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const count=(value:number)=>value.toLocaleString("pt-BR");
const medium=(v:string|null)=>v==="mobile"?"Celular":v==="desktop"?"Computador":"-";

export function GrokSalesPanel({data}:{data:GrokSales|null}){
  const head=<AdminPageHeader title="Vendas do Grok Bot" description="Oferta avulsa • Horário de Brasília • Hoje é parcial." />;
  const back=<Link data-ap-button="secondary" href="/admin/comportamento">Voltar a Comportamento</Link>;
  if(!data)return <div className={styles.content}>{head}<p role="status">Dados de vendas indisponíveis. Tente novamente mais tarde.</p>{back}</div>;
  const {sales,recent,counts,days,sessions}=data;
  function hits(traffic:string,event:string,target:string,device?:string){
    return counts.filter(r=>(!device || r.device===device) && r.traffic===traffic && r.event===event && r.target===target).reduce((total,r)=>total+Number(r.total),0);
  }
  const sum=(key:"paid"|"assigned"|"revenue"|"refunded"|"disputed"|"meta"|"errors"|"stripe")=>sales.reduce((total,s)=>total+Number(s[key]),0);
  const assigned=sales.reduce((n,row)=>n+(row.ad || row.offer_code ? row.paid:0),0);
  return <div className={styles.content+" "+ui.layout}>
    {head}
    <div className={ui.line}>{back}{[7,30,90].map(n=><Link key={n} prefetch={false} aria-current={n===days?"page":undefined}
      data-ap-button={n===days?"primary":"secondary"} href={"/admin/comportamento?versao=grok&periodo="+n}>{n} dias</Link>)}
      <a data-ap-button="secondary" download href={"/api/admin/comportamento/exportar?versao=grok&periodo="+days}>Baixar dados diários em CSV</a>
    </div>
    <section className={styles.metrics+" "+ui.grokMetrics} aria-label="Resultados">
      <MetricCard label="Visitas medidas" value={count(hits("human","view","page"))} detail="Público provável com permissão" />
      <MetricCard label="Cliques em comprar" value={count(hits("human","click","offer.buy"))} detail="Público provável com permissão" />
      <MetricCard label="Checkouts na Stripe" value={sessions?count(sessions.total)+(sessions.partial?"+":""):"Indisponível"} detail="Sessões do link, inclusive reaberturas" />
      <MetricCard label="Compras pagas" value={count(sum("paid"))} detail={count(assigned)+" com origem • "+count(sum("paid")-assigned)+" sem atribuição"}/>
      <MetricCard label="Receita confirmada" value={money(sum("revenue"))} detail="Exclui estornos e disputas. Antes das taxas."/>
      <MetricCard label="Acessos vinculados" value={count(sum("assigned"))} detail="Compras pagas associadas a uma conta"/>
    </section>
    <section className={box}><h2>Comparação dos criativos</h2>
      <p>As vendas pagas incluem as identificadas só pelo link. Um link compartilhado mantém o código da peça. Visitas e cliques contam apenas com permissão de uso e tráfego humano provável.</p>
      <div className={ui.scroll} tabIndex={0} role="region" aria-label="Resultados por criativo"><table>
        <thead><tr>{["Criativo","Pagas","Receita","Só pelo link","Aceitas pela Meta",...Object.values(grokStages)].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{grokVariants.map(variant=>{
          const attributed = sales.filter(row=>saleVariant(row)===variant);
          return <tr key={variant}><th scope="row">{variant}</th>
            <td>{count(attributed.reduce((n,r)=>n+r.paid,0))}</td>
            <td>{money(attributed.reduce((n,r)=>n+Number(r.revenue),0))}</td>
            <td>{count(attributed.reduce((n,r)=>n+(r.ad?0:r.paid),0))}</td>
            <td>{count(attributed.reduce((n,r)=>n+r.meta,0))}</td>
            {Object.keys(grokStages).map(key=><td key={key}>{count(hits("human","signal",variant+"."+key))}</td>)}
          </tr>;
        })}</tbody>
      </table></div>
      <p className={ui.hint}>A comparação começa com a nova marcação. Zero indica ausência de registros neste recorte. A Meta decide a atribuição nos relatórios de anúncios.</p>
      <h3>Sessões do link de pagamento</h3>
      {sessions ? <>
        <p>Abertas · {count(sessions.open)}   Expiradas · {count(sessions.expired)}   Concluídas sem pagamento confirmado · {count(sessions.awaiting)}   Pagas · {count(sessions.paid)}</p>
        <p className={ui.hint}>{sessions.partial && "Amostra parcial da Stripe. "}As sessões são agrupadas pela data de abertura. Podem incluir reaberturas e pagamentos estornados. O total de compras usa a confirmação na Apogee.</p>
      </> : <p role="status">A Stripe não retornou as sessões. Tente novamente mais tarde.</p>}
    </section>
    <section className={box}><h2>Compras por anúncio</h2>
      <p>{data.live?"Produção":"Ambiente de testes"} • {sum("refunded")} estornos • {sum("disputed")} disputas • {sum("stripe")} sessões com metadados • {sum("meta")} eventos aceitos pela Meta</p>
      <p role="status">{data.meta?"Credenciais da API de Conversões configuradas.":"Envio à Meta inativo. A atribuição na Stripe funciona separadamente."} {sum("errors")>0 && sum("errors")+" vendas com falha de sincronização."}</p>
      {sales.length?<div className={ui.scroll} tabIndex={0} role="region" aria-label="Totais por origem"><table>
        <thead><tr>{["Anúncio","Origem","Campanha","Conjunto","Aparelho","Pagas","Receita","Meta"].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{sales.map(r=><tr key={[r.source,r.campaign,r.adset,r.ad,r.device,r.offer_code].join("-")}><th scope="row">{r.ad??r.offer_code??"Sem atribuição"}</th>
          <td>{r.source??(r.offer_code?"Link da oferta":"-")}</td><td>{r.campaign??"-"}</td><td>{r.adset??"-"}</td><td>{medium(r.device)}</td>
          <td>{count(r.paid)}</td><td>{money(Number(r.revenue))}</td><td>{count(r.meta)}</td></tr>)}</tbody>
      </table></div>:<p>Nenhuma compra registrada neste período.</p>}
      <p className={ui.hint}>O envio à Meta exige autorização e um código de clique válido. Sem referência reconhecida, a compra fica sem atribuição. A Meta aplica as próprias regras de crédito.</p>
      {recent.length>0 && <><h3>Últimos 50 pagamentos</h3><div className={ui.scroll} tabIndex={0} role="region" aria-label="Pagamentos do curso"><table>
        <thead><tr>{["Data","Situação","Anúncio","Stripe","Meta"].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{recent.map(r=><tr key={r.payment_intent_id}><th scope="row">{r.day}</th>
          <td>{r.status==="paid"?"Pago":r.status==="refunded"?"Estornado":"Em disputa"}</td><td>{saleVariant(r)??r.ad??"Sem atribuição"}{r.offer_code && !r.ad && " · link"}</td>
          <td><a data-ap-button="secondary" href={"https://dashboard.stripe.com/"+(data.live?"":"test/")+"payments/"+encodeURIComponent(r.payment_intent_id)} target="_blank" rel="noreferrer">Ver pagamento</a>{r.ad && !r.stripe && " Sem metadados"}</td>
          <td>{r.meta?"Aceito":r.last_error==="both" || r.last_error==="meta"?"Erro":"Sem envio"}</td></tr>)}</tbody>
      </table></div></>}
    </section>
    <section className={box}><h2>Visitas e cliques</h2>
      <div className={ui.scroll} tabIndex={0} role="region" aria-label="Cliques por tipo de tráfego"><table>
        <thead><tr>{["Etapa","Celular · provável humano","Computador · provável humano","Inconclusivo","Automação e suspeita","Interno"].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{steps.map(([label,event,target])=>{
          const hit=(traffic:string,device?:string)=>count(hits(traffic,event,target,device));
          return <tr key={event+target}><th scope="row">{label}</th><td>{hit("human","mobile")}</td><td>{hit("human","desktop")}</td><td>{hit("unknown")}</td><td>{count(hits("bot",event,target)+hits("suspect",event,target))}</td><td>{hit("internal")}</td></tr>;
        })}</tbody>
      </table></div>
      <p className={ui.hint}>Cada etapa conta uma vez por visualização autorizada, exceto cliques repetidos. A última seção vista pode ser a de quem comprou. As visitas e as vendas têm coberturas diferentes. No CSV, os recortes por anúncio já estão nos totais de uso.</p>
      <h3>Uso do curso</h3>
      <p>Acompanhe quantas vezes os alunos começam ou retomam a trilha, consultam materiais e abrem o assistente. O relatório agrupa as ações sem identificar o aluno e preserva os limites para grupos pequenos.</p>
      <div className={ui.line}>
        <Link prefetch={false} data-ap-button="secondary" href="/admin/comportamento?versao=trafego&pagina=P042&metrica=clicks&dias=30">Ver ações no curso em 30 dias</Link>
      </div>
      <h3>Parâmetros para os anúncios da Meta</h3><p>Use este texto no campo “Parâmetros de URL” do anúncio. Na sessão de checkout da Stripe, procure o campo <code>grok_anuncio</code> em Metadados.</p>
      <p dir="ltr"><code>{metaParams}</code></p>
    </section>
  </div>;
}
