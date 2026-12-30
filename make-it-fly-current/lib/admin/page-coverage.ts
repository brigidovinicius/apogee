import inventory from "@/contracts/behavior-inventory.json";
import { pageModels } from "../page-contract";
import { contentPages } from "../content-contract";
import { pilotPages } from "../pilot-contract";
import { pageQuery } from "./page-report";
import { pilotQuery } from "./pilot-report";
import { contentQuery } from "./content-report";
import type { Selection } from "./behavior-scope";

const checks:Record<string,string>={
  P022:"Verificar respostas vigentes. A pesquisa tem relatório próprio.",
  P033:"Conferir vínculos na origem. O código do voucher fica fora da medição.",
  P051:"Testar permissão, recusa e revogação em conta fictícia.",
  P059:"Testar configuração inicial sem registrar os campos.",
  P060:"Testar edição e cancelamento em perfil fictício.",
  P061:"Testar atualização e remoção sem registrar interesses.",
  P105:"Conferir acesso e totais no painel de pesquisas.",
  P133:"Somente pedidos de abertura da aula de nota fiscal na Trilha.",
  P134:"Somente pedidos de abertura da aula da equipe IA na Trilha.",
};
function area(path:string){
  if(path.includes("beneficios"))return "Benefícios";
  if(/eventos?|galeria|pesquisas/.test(path))return "Eventos";
  if(/blog|posts|editorial|guias/.test(path))return "Conteúdo";
  if(/trilha|cursos/.test(path))return "Educação";
  if(/radar|colecoes|calendario|oportunidades|competicoes/.test(path))return "Radar";
  if(path.startsWith("/admin"))return "Administração";
  if(path.startsWith("/membros"))return "Membros";
  return "Site";
}
export const coverage=Object.entries(inventory).map(([id,row])=>{
  const version=pageModels[id]?4:contentPages[id]?3:pilotPages[id]?2:null;
  const state=version ? "Jornada v"+version : checks[id] && row.mode==="mínima" ? "Ação na origem" :
    row.mode==="teste"?"Teste restrito":row.mode==="atalho"?"Atalho":"Só operação";
  const owner=row.app==="Radar"?"Radar":area(row.path);
  const check=checks[id] ?? (row.mode==="teste"?"Conferir permissões e ausência de coleta.":
    row.mode==="operacional"?"Validar resultado na origem, sem rastrear a tela.":
    row.mode==="atalho"?"Verificar redirecionamento sem contar duas vezes.":
    row.mode==="mínima"?"Conferir somente os sinais autorizados.":"Conferir abertura, objetivo, saída e recusa.");
  const label=pageModels[id]?.label ?? contentPages[id]?.label ?? pilotPages[id]?.label;
  return {...row,id,version,state,owner,check,label};
});

export function coverageLink(filter:Selection,id:string){
  if(pageModels[id])return pageQuery(filter,id)+"#jornada";
  if(contentPages[id])return contentQuery(filter,id)+"#acoes";
  if(pilotPages[id])return pilotQuery(filter,id)+"#acoes";
  if(id==="P133" || id==="P134")return pageQuery(filter,"P068")+"#aulas";
  return null;
}
