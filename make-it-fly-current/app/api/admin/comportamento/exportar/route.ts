import { getGrokSales } from "@/lib/admin/grok-sales";
import { saleVariant, grokSignals } from "@/lib/grok-campaign";
import { getTrafficOverview } from "@/lib/admin/traffic";
import { trafficLabels } from "@/lib/traffic";
import { actionName,trafficPages } from "@/lib/admin/traffic-report";
import { calendarResults,otherControls } from "@/lib/journey-actions";
import { getPageOverview } from "@/lib/admin/pages";
import { modelPlaces,pageModels } from "@/lib/page-contract";
import { getContentOverview } from "@/lib/admin/content";
import { articlePlaces,contentPages } from "@/lib/content-contract";
import { getPilotOverview } from "@/lib/admin/pilot";
import { pilotEvents, pilotPages } from "@/lib/pilot-contract";
import { places } from "@/lib/admin/pilot-report";
import { getBehaviorOverview } from "@/lib/admin/behavior";
import { devices, events, pages, targetLabel, type BehaviorParams } from "@/lib/admin/behavior-scope";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
function cell(value: string) {
  // Keep spreadsheets from treating a label as a formula, even on historical rows.
  const text = /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  if (query.getAll("versao").includes("grok")) {
    const period = query.get("periodo");
    if (query.size !== 2 || (period !== "7" && period !== "30" && period !== "90"))
      return new Response(null,{status:400,headers});
    const data = await getGrokSales(period==="7"?7:period==="90"?90:30, true);
    if (!data) return new Response(null,{status:503,headers});
    const lines = [["Data","Ambiente","Base","Dispositivo","Tráfego","Evento","Alvo","Criativo","Origem",
      "Contagem","Pagas","Receita em centavos BRL","Estornos","Disputas","Aceitas pela Meta","Falhas de sincronização",
      "Acessos vinculados","Metadados na Stripe","Cobertura das sessões"]];
    const mode = data.live ? "Produção" : "Teste";
    for (const r of data.counts) {
      const variant = r.event === "signal" && Object.hasOwn(grokSignals,r.target) ? r.target.split(".")[0] : "";
      lines.push([r.day??"",mode,variant?"Recorte de anúncio":"Uso",r.device,r.traffic,r.event,r.target,variant,"",
        String(r.total),"","","","","","","","",""]);
    }
    const checkout = data.sessions;
    const coverage = !checkout ? "Indisponível" : checkout.partial ? "Parcial" : "Completa";
    if (!checkout?.days.length) {
      lines.push(["",mode,"Checkout","","","total","","","",checkout?"0":"","","","","","","","","",coverage]);
    }
    for (const row of checkout?.days ?? []) {
      for (const key of ["total","open","expired","awaiting","paid"] as const) {
        lines.push([row.day,mode,"Checkout","","",key,"","","",String(row[key]),"","","","","","","","",coverage]);
      }
    }
    for (const r of data.sales) {
      lines.push([r.day??"",mode,"Vendas",r.device??"","","","",saleVariant(r)??(r.ad?"Outro":"Sem atribuição"),r.source??(r.offer_code?"Link da oferta":""),"",
        ...[r.paid,r.revenue,r.refunded,r.disputed,r.meta,r.errors,r.assigned,r.stripe].map(String),""]);
    }
    return new Response("\uFEFF"+lines.map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n",{headers:{
      ...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="grok-'+period+'-dias.csv"'}});
  }
  const params: BehaviorParams = {};
  for (const key of ["item", "pagina", "dias", "inicio", "fim", "dispositivo", "evento", "busca"]) {
    const values = query.getAll(key);
    params[key] = values.length > 1 ? values : values[0];
  }
  if(query.getAll("versao").includes("trafego")){
    for(const key of ["versao","serie","metrica","bloco"]){
      const values=query.getAll(key);
      params[key]=values.length>1?values:values[0];
    }
    const data=await getTrafficOverview(params);
    if(data.state==="invalid" || query.has("formato"))return new Response(null,{status:400,headers});
    if(data.state!=="ready")return new Response(null,{status:503,headers});
    const lines=[["Série","Início","Fim","Período","Página","Nome","Post","Título","Dispositivo","Classificação","Evento","Alvo","Descrição","Contagem","Cobertura"]];
    for(const row of data.rows){
      const [event,label]=actionName(row);
      lines.push(["v"+row.version,data.range.start,data.range.end,data.range.partial?"Parcial":"Completo",
        row.page,(data.filter.legacy?pages:trafficPages)[row.page],data.filter.item,data.title??"",devices[row.device],
        trafficLabels[row.traffic],event,row.target,label,row.total,data.masked?"Há recortes protegidos":""]);
    }
    return new Response("\uFEFF"+lines.map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n",{headers:{
      ...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="trafego-apogee.csv"'}});
  }
  if(query.getAll("versao").length===1 && query.get("versao")==="4"){
    if(query.has("formato"))return new Response(null,{status:400,headers});
    const data=await getPageOverview(params,false);
    if(data.state!=="ready")return new Response(null,{status:data.state==="invalid"?400:503,headers});
    const {report,hidden}=data;
    const lines=[["Versão","Data","Dia","Página","Modelo","Caminho","Dispositivo","Evento","Alvo","Descrição","Contagem","Cobertura"]];
    for(const row of report.rows){
      const spec=pageModels[row.page];
      const label=spec.actions[row.target]?.[0] ?? otherControls[row.target] ?? calendarResults[row.target] ?? spec.sections[row.target]?.[0] ?? modelPlaces[row.target] ?? "";
      lines.push(["v4",row.day,row.day===report.today?"Parcial":"Completo",row.page,spec.label,spec.path,devices[row.device],
        pilotEvents[row.event],row.target,label,row.total,hidden.includes(row.page)?"Volume protegido no período":""]);
    }
    return new Response("\uFEFF"+lines.map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n",{headers:{
      ...headers,"Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":'attachment; filename="apogee-paginas-'+report.filter.pagina+'-'+report.range.start+'-'+report.range.end+'.csv"'}});
  }
  if(query.getAll("versao").length===1 && query.get("versao")==="3"){
    const format=query.get("formato");
    if(query.getAll("formato").length>1 || (format!==null && format!=="posts"))return new Response(null,{status:400,headers});
    const result=await getContentOverview(params,format==="posts");
    if(result.state!=="ready") return new Response(null,{status:result.state==="invalid"?400:503,headers});
    const {report,filter,chosen}=result;
    const postsCsv=(lines:string[][],name:string)=>new Response("\uFEFF"+lines.map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n",{headers:{
      ...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="apogee-posts-'+name+'-'+report.range.start+'-'+report.range.end+'.csv"'}});
    if(format==="posts"){
      const lines=[["Início","Fim","Último dia","Área","Dispositivo","Post","Título","Publicação","Cobertura","Aberturas","Em foco","Chegadas ao final","Com ação"]];
      for(const row of result.items){
        const value=(v:number)=>row.views ? String(v) : "";
        lines.push([report.range.start,report.range.end,report.range.partial?"Parcial":"Completo",
          contentPages[filter.pagina]?.label ?? "Público e membros",devices[filter.dispositivo],row.code,row.title,
          row.active?"Publicado":"Fora de publicação",row.protected?"Volume protegido":row.views?"Com registros":"Sem registros",
          value(row.views),value(row.reading),value(row.goal),value(row.clicked)]);
      }
      return postsCsv(lines,"lista");
    }
    const lines=[["Versão","Data","Dia","Tela","Página","Item","Título","Dispositivo","Evento","Alvo","Descrição","Contagem"]];
    for(const row of report.rows){
      const spec=contentPages[row.page];
      const label=spec.actions[row.target]?.[0] ?? otherControls[row.target] ?? calendarResults[row.target] ?? spec.sections[row.target]?.[0] ?? spec.signals[row.target] ??
        articlePlaces[row.target] ?? "";
      lines.push(["v3",row.day,row.day===report.today?"Parcial":"Completo",row.page,spec.label,
        filter.item || "Blog",chosen?.title ?? "",devices[row.device],row.event==="goal"?"Chegada ao final":row.event==="goal_seen"?"Base de leituras em foco":pilotEvents[row.event],row.target,label,row.total]);
    }
    return postsCsv(lines,filter.item || "diario");
  }
  if (query.has("versao")) {
    if (query.getAll("versao").length !== 1 || query.get("versao") !== "2") return new Response(null,{status:400,headers});
    const result = await getPilotOverview(params,false);
    if (result.state !== "ready") return new Response(null,{status:result.state === "invalid" ? 400 : 503,headers});
    const {range,rows} = result.report;
    const lines = [["Versão","Data","Dia","Código","Página","Evento","Alvo","Posição ou destino","Detalhe","Dispositivo","Contagem"]];
    for (const r of rows) {
      const spec = pilotPages[r.page];
      const place = r.target.split(".")[0];
      lines.push(["v2",r.day,range.partial && r.day === range.end ? "Parcial":"Completo",r.page,spec.label,
        pilotEvents[r.event],r.target,spec.sections[place]?.[0] ?? places[r.target] ?? "",
        spec.actions[r.target]?.[0] ?? otherControls[r.target] ?? spec.signals[r.target] ?? "",devices[r.device],r.total]);
    }
    return new Response("\uFEFF"+lines.map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n",{headers:{
      ...headers,"Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":'attachment; filename="apogee-jornadas-v2-'+range.start+'-'+range.end+'.csv"',
    }});
  }
  const report = await getBehaviorOverview(params);
  if (report.state !== "ready") {
    return new Response("Não foi possível exportar este recorte.", {
      status: report.state === "invalid" ? 400 : 503, headers,
    });
  }
  const { range, table } = report;
  const rows = [
    ["Início", "Fim", "Último dia", "Código da página", "Página", "Código do evento", "Evento", "Alvo", "Ação ou marco", "Dispositivo", "Contagem"],
    ...table.matches.map(row => [range.start, range.end, range.partial ? "Parcial" : "Completo",
      row.page, pages[row.page] ?? row.page, row.event, events[row.event] ?? row.event,
      row.target, targetLabel(row), devices[row.device] ?? row.device, row.total]),
  ];
  return new Response("\uFEFF" + rows.map(row => row.map(cell).join(";")).join("\r\n") + "\r\n", {
    headers: {
      ...headers, "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="apogee-comportamento-' + range.start + '-' + range.end + '.csv"',
    },
  });
}
