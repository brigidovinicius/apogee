import { contentCode, contentPages, articlePlaces } from "../content-contract";
import { pageModels, modelPlaces } from "../page-contract";
import { pilotEvents, pilotPages, type PilotSpec } from "../pilot-contract";
import { calendarResults, otherControls } from "../journey-actions";
import { trafficKinds, type Traffic, type TrafficVersion } from "../traffic";
import { pages, events, targetLabel, reportQuery, parseBehaviorParams, type Selection, type BehaviorParams } from "./behavior-scope";
import { places } from "./pilot-report";

export const specs: Record<string,PilotSpec> = {...pilotPages,...contentPages,...pageModels};
export const trafficPages = Object.fromEntries(Object.entries(specs).sort(([a],[b])=>a.localeCompare(b))
  .map(([id,s])=>[id,id+" · "+(contentPages[id]?"Post · ":"")+s.label]));
export const metrics = {
  views:"Visualizações", focus:"Leituras em foco", navigation:"Navegações", clicks:"Acionamentos",
  actions:"Leituras com ação", registered:"Ações registradas", goals:"Objetivos", answers:"Respostas da agenda",
};
export type Metric = keyof typeof metrics;
export type TrafficFilter = Selection & {item:string;legacy:boolean;metric:Metric};
export function parseTraffic(params:BehaviorParams):TrafficFilter|null {
  const {pagina="all",serie="paginas",item="",metrica="views"}=params;
  const legacy=serie==="anterior";
  if(params.formato!==undefined) return null;
  if (serie!=="paginas" && !legacy) return null;
  const selection=parseBehaviorParams({...params,pagina:"all"});
  if (!selection || selection.evento!=="all" || selection.busca || selection.bloco!==1 ||
      typeof pagina!=="string" || (pagina!=="all" && !Object.hasOwn(legacy?pages:specs,pagina)) ||
      typeof metrica!=="string" || !Object.hasOwn(metrics,metrica) ||
      (legacy ? ["goals","answers"].includes(metrica) : metrica==="registered") || typeof item!=="string" ||
      (item && (!contentCode(item) || legacy || (pagina!=="all" && !Object.hasOwn(contentPages,pagina))))) return null;
  return {...selection,pagina,item,legacy,metric:metrica as Metric};
}
export function trafficQuery(filter:Selection, legacy=false, item="",metric:Metric="views",page=filter.pagina){
  const q=new URLSearchParams(reportQuery({...filter,pagina:page,bloco:1,busca:"",evento:"all"}));
  q.set("versao","trafego");
  if(legacy) q.set("serie","anterior");
  if(item) q.set("item",item);
  if(metric!=="views") q.set("metrica",metric);
  return q.toString();
}
export type TrafficRow={version:TrafficVersion; page:string; device:"desktop"|"mobile";event:string;
  target:string; traffic:Traffic; total:string};
export function actionName(row:TrafficRow){
  if(row.version===1) return [events[row.event]??row.event,targetLabel(row)];
  const spec=specs[row.page], key=row.target;
  const where=row.version===2?places:row.version===3?articlePlaces:modelPlaces;
  const label=row.event==="navigation" || row.event==="arrival" ? where[key] :
    spec.actions[key]?.[0] ?? otherControls[key] ?? calendarResults[key] ?? spec.sections[key]?.[0] ?? spec.signals[key];
  const event=row.version===3 && row.event==="goal"?"Chegada ao final":pilotEvents[row.event as keyof typeof pilotEvents];
  return [event??row.event, label ?? (key==="page"?spec.label:key)];
}

export function metricOf(row:TrafficRow):Metric|undefined {
  switch(row.event){
    case "page_view": case "view": return "views";
    case "reading_start": case "reading": return "focus";
    case "navigation": return "navigation";
    case "click": case "repeat": case "cta_click": return "clicks";
    case "any_click": case "reading_action": return "actions";
    case "action": return "registered";
    case "goal": return "goals";
    case "result": return "answers";
  }
}
export type Counts = Partial<Record<Traffic,number>>;
function add(counts:Counts,key:Traffic,value:number){
  const n=(counts[key]??0)+value;
  if (!Number.isSafeInteger(n) || value<=0) throw Error("Invalid traffic total");
  counts[key]=n;
}
export function summarizeTraffic(rows:TrafficRow[],filter:TrafficFilter) {
  const available = new Set<Traffic>();
  const totals: Partial<Record<Metric,Counts>>={};
  const pagesById=new Map<string,Counts>();
  const details=new Map<string,{event:string;action:string;target:string;counts:Counts}>();
  for(const row of rows){
    const value=Number(row.total);
    if(!Number.isSafeInteger(value)||value<=0)throw Error("Invalid traffic total");
    available.add(row.traffic);
    const metric=metricOf(row);
    if(metric){
      add(totals[metric]??={},row.traffic,value);
      if(metric===filter.metric){
        const counts=pagesById.get(row.page)??{};
        add(counts,row.traffic,value);
        pagesById.set(row.page,counts);
      }
    }
    if(filter.pagina!=="all"){
      const key=row.event+"/"+row.target;
      const [event,action]=actionName(row);
      const entry=details.get(key)??{event,action,target:row.target,counts:{}};
      add(entry.counts,row.traffic,value);
      details.set(key,entry);
    }
  }
  const sum=(counts:Counts)=>trafficKinds.reduce((n,k)=>k==="internal"?n:n+(counts[k]??0),0);
  const byPage=[...pagesById].sort(([a,x],[b,y])=>sum(y)-sum(x)||a.localeCompare(b));
  return {totals,available,byPage,details:[...details.values()]};
}
