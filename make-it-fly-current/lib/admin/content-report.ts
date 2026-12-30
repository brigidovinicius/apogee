import {contentCode,contentPages} from "../content-contract";
import {parseBehaviorParams,reportQuery,type BehaviorParams,type Selection} from "./behavior-scope";
import type {PilotReport} from "./pilot-report";

export const contentSize=20;
export type ContentFilter=Selection & {item:string};
export type ItemTotal={code:string;title:string;canonical:string|null;active:boolean;views:number;reading:number;
  clicked:number;seen:number;goal:number;protected:boolean};
export type ContentOverview={state:"disabled"|"invalid"|"unavailable"} | {state:"ready";report:PilotReport;
  active:boolean;filter:ContentFilter;chosen:ItemTotal|null;items:ItemTotal[];found:number;
  protected:boolean;catalogued:number};
export function parseContent(params:BehaviorParams):ContentFilter|null{
  const {pagina="all",item=""}=params;
  if(typeof pagina!=="string" || (pagina!=="all" && !Object.hasOwn(contentPages,pagina)) || typeof item!=="string")return null;
  const common=parseBehaviorParams({...params,pagina:"all"});
  if(!common || common.evento!=="all" || (item && !contentCode(item)))return null;
  return {...common,pagina,item};
}
export function contentQuery(filter:Selection,page=filter.pagina,item="",block=1,search=""){
  const query=reportQuery({...filter,pagina:page,evento:"all",bloco:block,busca:search});
  return "versao=3&"+query+(item?"&item="+encodeURIComponent(item):"");
}
