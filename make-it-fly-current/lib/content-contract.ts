import { otherAction } from "./journey-actions";
import type { PilotEvent, PilotSpec } from "./pilot-contract";

export type ContentSpec = PilotSpec & { finish:true };
export type ContentEvent = PilotEvent & { item:string };
export const contentCode=(value:unknown):value is string=>typeof value==="string" && /^K(?:\d{4}|[1-9]\d{4,11})$/.test(value) && value!=="K0000";

function article(member:boolean):ContentSpec {
  return {
    path:member?"/membros/blog/[slug]":"/blog/[slug]", legacy:member?null:"blog_article",
    label:member?"Área de membros":"Blog público", goal:"Chegar ao fim do post", finish:true,
    sections:{ opening:["Abertura","[data-cj-page] > header"], contents:["Índice","[data-cj-page] nav:has(details)"],
      body:["Texto","[data-cj-page] > article"], practice:["Exemplo prático","[data-cj-page] > article > section:first-child"],
      middle:["Meio do texto","[data-cj-middle]"],closing:["Último trecho","[data-cj-last]"],
      sources:["Fontes","[data-blog-article-sources]"], end:["Final","[data-cj-end]"] },
    actions:{ "opening.back":["Voltar ao Blog","[data-cj-page] nav:first-child a"],
      "opening.share":["Compartilhar","[data-cj-page] header + div button"],
      "contents.open":["Abrir índice","[data-cj-page] nav details summary"],
      "contents.jump":["Ir a uma seção",'[data-cj-page] a[href^="#secao-"]'],
      "body.read":["Ler outro post",'[data-cj-page] article a:is([href^="/blog/"],[href^="/membros/blog/"])'],
      "body.internal":["Outro link interno",'[data-cj-page] article a[href^="/"]'],
      "body.reference":["Link externo no texto",'[data-cj-page] article a[href^="https://"]'],
      "sources.open":["Consultar referência","[data-blog-article-sources] a"],
      "end.back":["Voltar ao Blog","[data-cj-end] a"] }, signals:{},
  };
}
export const contentPages:Record<string,ContentSpec>={ P004:article(false),P035:article(true) };
export const contentIds=Object.keys(contentPages);
export const contentLabels=Object.fromEntries(contentIds.map(id=>[id,contentPages[id].label]));
export const articlePlaces:Record<string,string>={
  featured:"Destaque do Blog",list:"Lista do Blog",other:"Outro post",index:"Voltar à lista",
  internal:"Outra página do site",external:"Link externo",unknown:"Origem desconhecida",
};
export function contentId(path:string):string|null{
  if(/^\/blog\/[a-z0-9_-]+\/?$/.test(path))return "P004";
  if(/^\/membros\/blog\/[a-z0-9_-]+\/?$/.test(path))return "P035";
  return null;
}
export function isContentSignal(row:{page:string;event:string;target:string}){
  const {page,event,target}=row;
  if(typeof page!=="string" || !Object.hasOwn(contentPages,page) || typeof target!=="string")return false;
  const spec=contentPages[page];
  switch(event){
    case "view":case "goal":case "goal_seen":case "reading":case "any_click":case "scrollable":return target==="page";
    case "arrival":return ["unknown","featured","list","other"].includes(target);
    case "navigation":return ["other","index","external","internal"].includes(target);
    case "present":case "section":case "pause":case "last":case "quiet":return Object.hasOwn(spec.sections,target);
    case "exposure":case "assisted":return Object.hasOwn(spec.actions,target);
    case "click":case "repeat":return Object.hasOwn(spec.actions,target)||otherAction(target);
    case "depth":return ["25","50","75","100"].includes(target);
    case "focus":return ["15","30","60"].includes(target);
    default:return false;
  }
}
export function isContentEvent(input:unknown):input is ContentEvent {
  if(!input || typeof input!=="object" || Array.isArray(input) || Object.keys(input).length!==5)return false;
  const e=input as ContentEvent;
  return (e.device==="mobile"||e.device==="desktop") && isContentSignal(e) && contentCode(e.item);
}
