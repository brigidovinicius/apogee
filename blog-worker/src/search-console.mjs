import {readFileSync} from 'node:fs';

// The file is mounted read-only. Google queries are never sent to the writer.
// The only text allowed to influence the prompt is this local editorial guide.
const themes=[
 ['olimpiadas',/olimpiada|olimpiad|\bob(me?p|i|q|f|a)\b/,'Explique quem pode competir e diferencie inscrição, prova e resultado.'],
 ['estagios',/estagio|aprendiz/,'Destaque os requisitos para estudantes e o prazo de candidatura, se confirmados.'],
 ['bolsas',/bolsa|iniciacao cientifica|fapes|cnpq|intercambio/,'Separe elegibilidade, duração, benefício e fim das inscrições, quando comprovados.'],
 ['hackathons',/hackathon|maratona de programacao/,'Mostre o que a equipe precisa preparar e em qual etapa do desafio.'],
 ['neuro',/dendrit|axonio|neuronio/,'Explique a função de cada estrutura em linguagem de estudante.'],
 ['http',/\b(http|put|delete|post|get)\b/,'Responda quando usar a operação e mostre o efeito em um projeto web.'],
 ['ml',/recall|precision|classificad|aprendizado de maquina|matriz de confusao/,'Mostre o que a métrica mede e como interpretar os erros em um projeto de IA.'],
 ['ia',/\bia\b|inteligencia artificial|grok|chatgpt|copilot|\bllm\b/,'Diga o que um estudante consegue fazer com a ferramenta e seus limites.'],
 ['programacao',/programacao|python|javascript|github|paralelo|codigo|algoritmo/,'Explique a decisão que uma equipe tomaria ao programar um projeto.'],
 ['negocios',/negocio|empreendedor|startup|marketing|pitch/,'Mostre como aplicar o conceito no primeiro projeto de uma equipe.'],
 ['cursos',/curso|inscricoes abertas|edital|qualificacao/,'Diferencie período de inscrição, realização e divulgação dos resultados.']
];
export function parseSignals(doc,at=new Date()){
  if(doc?.version!==1 || doc.property!=='sc-domain:apogee.community'||!['console','api'].includes(doc.source)||
    !Number.isSafeInteger(doc.rows)||doc.rows<1||doc.rows>25000||
    ![doc.start,doc.end].every(s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s)
    ||doc.start>doc.end||Date.parse(doc.end)>+at||+at-Date.parse(doc.end)>35*86400000)return null;
  const scores={};
  for(const [k] of themes){
    const v=doc.groups?.[k];
    if(!Array.isArray(v)||v.length!==3||!v.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)||v[0]>doc.rows||v[1]>v[2]||v[0]>v[2]||(!v[0]&&v[2]))return null;
    scores[k]=v[2]<3?0:Math.min(6,Math.floor(Math.log2(v[2]+1)/2)+(v[1]>0?2:0));
  }
  return scores;
}
export function readSignals(at=new Date()){
  try{const raw=readFileSync('/app/config/search-console.json','utf8');return raw.length<=4096?parseSignals(JSON.parse(raw),at):null;}catch{return null;}
}
export function searchIntent(title,scores){
  const text=String(title??'').slice(0,500).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  let best={score:0,hint:'',key:null};
  if(scores)for(const [key,rule,hint] of themes)if(scores[key]>best.score&&rule.test(text))best={score:scores[key],hint,key};
  return best;
}
export function orderByInterest(plans,scores){
  if(!scores)return plans;
  return plans.map(p=>({p,score:searchIntent(p.question,scores).score})).sort((a,b)=>b.score-a.score).map(x=>x.p);
}
export function selectionOutcome(title){
  const text=String(title??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  return /^(?:resultado (?:final|preliminar|parcial)|homologacao|gabarito|nota de pesar|falecimento)\b/.test(text)&&!/(prorrog|inscri|reabert|retifica|nova chamada)/.test(text);
}
