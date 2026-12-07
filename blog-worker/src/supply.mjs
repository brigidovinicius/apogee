import {FOCUS_TARGETS,focusPool} from '../../make-it-fly-current/lib/blog/editorial-plan.mjs';

const RESERVE_DAYS=2;
const REPLENISH_BEFORE_MS=12*60*60*1000;

export function supplyStatus(approvedRows,at=new Date(),replenishBeforeMs=REPLENISH_BEFORE_MS){
  const counts=new Map();
  for(const row of approvedRows){
    const key=focusPool(row);
    if(!key)continue;
    const desk=counts.get(key)??{approved:0,lasting:0};
    const count=row.count??1;
    desk.approved+=count;
    if(!row.expires_at||+new Date(row.expires_at)>+at+replenishBeforeMs)desk.lasting+=count;
    counts.set(key,desk);
  }
  const by_editoria=FOCUS_TARGETS.map(({key,label,target})=>{
    const {approved,lasting}=counts.get(key)??{approved:0,lasting:0};
    const minimum=target*RESERVE_DAYS;
    return {key,label,approved,minimum,deficit:Math.max(0,minimum-approved),lasting};
  });
  const approvable=by_editoria.reduce((sum,desk)=>sum+desk.approved,0);
  const needed=by_editoria.reduce((sum,desk)=>sum+desk.minimum,0);
  const shortages=by_editoria.filter(desk=>desk.deficit>0);
  const level=approvable===0?'empty':shortages.length?'low':'ok';
  return {approvable,needed,by_editoria,level,
    alert:shortages.length?{code:level==='empty'?'supply_exhausted':'supply_below_reserve',
      approvable,needed,deficit:Math.max(0,needed-approvable),by_editoria:shortages}:null};
}

export function desksToReplenish(stock){
  const belowFloor=stock.by_editoria.filter(desk=>desk.lasting<desk.minimum);
  const desks=belowFloor.length?belowFloor:stock.by_editoria.filter(desk=>desk.lasting===desk.minimum);
  return desks.map(desk=>desk.key);
}

export function canUseApprovedTopic(stock,topic){
  const desk=stock.by_editoria.find(row=>row.key===focusPool(topic));
  return stock.level==='ok'&&!!desk&&desk.approved>desk.minimum;
}
