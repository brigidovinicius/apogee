import {FOCUS_TARGETS,focusPool} from '../../make-it-fly-current/lib/blog/editorial-plan.mjs';

const RESERVE_DAYS=2;

export function supplyStatus(approvedRows){
  const counts=new Map();
  for(const row of approvedRows){
    const key=focusPool(row);
    if(key)counts.set(key,(counts.get(key)??0)+row.count);
  }
  const by_editoria=FOCUS_TARGETS.map(({key,label,target})=>{
    const approved=counts.get(key)??0,minimum=target*RESERVE_DAYS;
    return {key,label,approved,minimum,deficit:Math.max(0,minimum-approved)};
  });
  const approvable=by_editoria.reduce((sum,desk)=>sum+desk.approved,0);
  const needed=by_editoria.reduce((sum,desk)=>sum+desk.minimum,0);
  const shortages=by_editoria.filter(desk=>desk.deficit>0);
  const level=approvable===0?'empty':shortages.length?'low':'ok';
  return {approvable,needed,by_editoria,level,
    alert:shortages.length?{code:level==='empty'?'supply_exhausted':'supply_below_reserve',
      approvable,needed,deficit:Math.max(0,needed-approvable),by_editoria:shortages}:null};
}
