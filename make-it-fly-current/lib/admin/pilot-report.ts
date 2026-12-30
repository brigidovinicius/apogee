import { isPageEvent, modelIds, pageModels } from "../page-contract";
import { contentIds, contentPages, isContentSignal } from "../content-contract";
import { destinations, isPilotRecord, pilotIds, pilotPages, type PilotEvent } from "../pilot-contract";
import { shiftBehaviorDay } from "./behavior-insights";
import { parseBehaviorParams, reportQuery, reportRange, type BehaviorParams, type Selection } from "./behavior-scope";

export type PilotRow = PilotEvent & { day: string; total: string };
export type LegacyRow = { page: string; total: string };
export const pilotLabels = Object.fromEntries(pilotIds.map(id => [id, pilotPages[id].label]));
export const places: Record<string,string> = { ...destinations, ...pilotLabels, unknown: "Origem desconhecida" };
export const pilotQuery = (filter: Selection, page = filter.pagina) =>
  "versao=2&" + reportQuery({ ...filter, pagina:page, evento:"all", busca:"", bloco:1 });
export function parsePilot(input: BehaviorParams) {
  const id = input.pagina ?? "all";
  if (typeof id !== "string" || (id !== "all" && !Object.hasOwn(pilotPages,id))) return null;
  const common = parseBehaviorParams({ ...input, pagina: "all" });
  return common && common.evento === "all" && !common.busca && common.bloco === 1 ? { ...common, pagina:id } : null;
}
export function safeTotal(value: string) {
  if (!/^[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error("Invalid pilot count");
  return Number(value);
}
export function buildPilotReport(today: string, rows: PilotRow[], filter: Selection, previous: LegacyRow[] = [], content=false, models=false) {
  const range = reportRange(today,filter);
  if (!range) return null;
  const ids = filter.pagina === "all" ? (models ? modelIds : content ? contentIds : pilotIds) : [filter.pagina];
  const totals = new Map<string,number>();
  const first = new Map<string,string>();
  const add = (key:string, value:number) => {
    const total = (totals.get(key) ?? 0) + value;
    if (!Number.isSafeInteger(total)) throw new Error("Invalid aggregate");
    totals.set(key,total);
  };
  const output: PilotRow[] = [];
  const earliest = shiftBehaviorDay(today,-89);
  const priorStart = shiftBehaviorDay(range.start,-range.days);
  const priorEnd = shiftBehaviorDay(range.start,-1);
  for (const {day,total,...row} of rows) {
    if (!(models ? isPageEvent(row) : content ? isContentSignal(row) && ["desktop","mobile"].includes(row.device) : isPilotRecord(row)) || shiftBehaviorDay(day,0) !== day) throw new Error("Invalid pilot dimensions");
    if (!ids.includes(row.page) || (filter.dispositivo !== "all" && filter.dispositivo !== row.device)
      || day < earliest || day > today) continue;
    const value = safeTotal(total);
    if (!first.has(row.page) || first.get(row.page)! > day) first.set(row.page, day);
    if (day < priorStart || day > range.end) continue;
    if (row.event === "view") {
      add([row.page,day,"openings"].join("/"),value);
      if(content) add(["all",day,"openings"].join("/"),value);
    }
    if (day < range.start) {
      if (row.event === "goal" || row.event === "goal_seen") {
        add([row.page,"prior",row.event].join("/"),value);
        if(content) add(["all","prior",row.event].join("/"),value);
      }
      continue;
    }
    add("day/"+day,value);
    add("device/"+row.device,value);
    add(row.page + "/total",value);
    for (const key of [row.page, "all"]) {
      add([key,row.event,row.target].join("/"),value);
      add([key,row.event].join("/"),value);
      add([key,day,row.event].join("/"),value);
      add([key,row.device,row.event].join("/"),value);
    }
    output.push({day,total,...row});
  }
  const get = (...keys:string[]) => totals.get(keys.join("/")) ?? 0;
  const compare=(id:string)=>{
    const complete = !range.partial && priorStart >= earliest && id !== "P045" &&
      Array.from({length:range.days*2},(_,i) => shiftBehaviorDay(priorStart,i)).every(d=>get(id,d,"openings") > 0);
    return complete ? {start:priorStart,end:priorEnd,
      goal:get(id,"prior","goal"),seen:get(id,"prior","goal_seen")} : null;
  }
  const list = ids.map(id => {
    const spec = models ? pageModels[id] : content ? contentPages[id] : pilotPages[id];
    const old = previous.find(r => r.page === spec.legacy);
    const views = get(id,"view");
    const comparison=compare(id);
    return { id, comparison, label:spec.label, hasData:get(id,"total") > 0, first:first.get(id), views,
      reading:get(id,"reading"), clicked:get(id,"any_click"), known:get(id,"last"), quiet:get(id,"quiet"),
      seen:get(id,"goal_seen"), goal:id === "P045" || (models && spec.minimal) ? views : get(id,"goal"),
      legacy:old ? safeTotal(old.total) : null, attempts:get(id,"attempt") };
  });
  const dayRows = Array.from({length:range.days},(_,i) => {
    const day = shiftBehaviorDay(range.start,i);
    return {day, hasData:get("day",day)>0, views:get("all",day,"view"), reading:get("all",day,"reading"),
      clicked:get("all",day,"any_click"), attempts:get("all",day,"attempt")};
  });
  const byDevice = ["mobile","desktop"].filter(d => filter.dispositivo === "all" || d === filter.dispositivo)
    .map(device => ({device, hasData:get("device",device)>0, views:get("all",device,"view"), reading:get("all",device,"reading"),
      clicked:get("all",device,"any_click"), attempts:get("all",device,"attempt")}));
  const count = (event: PilotEvent["event"], target?: string) => target ? get("all",event,target) : get("all",event);
  return { today, range, filter, list, dayRows, byDevice, count, combinedComparison:content ? compare("all") : null, rows:output };
}
export type PilotReport = NonNullable<ReturnType<typeof buildPilotReport>>;
