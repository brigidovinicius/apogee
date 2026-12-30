import { pageModels, modelIds } from "../page-contract";
import { parseBehaviorParams, reportQuery, type BehaviorParams, type Selection } from "./behavior-scope";
import type { PilotReport } from "./pilot-report";

export function parsePageReport(params:BehaviorParams){
  const id=params.pagina ?? "all";
  if(typeof id!=="string" || (id!=="all" && !Object.hasOwn(pageModels,id)) || params.item!==undefined)return null;
  const common=parseBehaviorParams({...params,pagina:"all"});
  return common && common.evento==="all" && !common.busca && common.bloco===1 ? {...common,pagina:id} : null;
}
export const pageQuery=(filter:Selection,id=filter.pagina)=>
  "versao=4&"+reportQuery({...filter,pagina:id,busca:"",evento:"all",bloco:1});
export const limitedModels=modelIds.filter(id=>pageModels[id].minimal || pageModels[id].path.startsWith("/membros/"));

export const sourceMetrics={
  store:["P018","Loja","Cadastros na lista de espera"],
  redeemed:["P030","Benefícios","Resgates iniciados"],
  verified:["P030","Benefícios","Resgates confirmados na data da revisão"],
  saved:["P029","Benefícios","Ofertas salvas no período e ainda salvas"],
  collections:["P037","Coleções","Coleções criadas e ainda existentes"],
  surveys:["P022","Pesquisas","Respostas recebidas e ainda vigentes"],
  vouchers:["P033","Voucher OpenAI","Vínculos de voucher registrados"],
} as const;
export type SourceKey=keyof typeof sourceMetrics;
export type PageOverview={state:"disabled"|"invalid"|"unavailable"} | {
  state:"ready";report:PilotReport;active:boolean;hidden:string[];
  operations:Partial<Record<SourceKey,number>> | null;
};
