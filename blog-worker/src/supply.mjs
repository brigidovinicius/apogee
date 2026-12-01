// Editorial stock vs. the daily publication target. Process health alone hid
// the 2026-11-30 outage: the worker was "ok" while nothing approvable was left.
// Measured 2026-11-17..30: 190 news items from primary feeds -> 4 eligible
// dossiers (~2%). Leads are reported with that yield, never counted as stock.
export const PRIMARY_LEAD_YIELD=0.02;
const int=v=>Math.max(0,Math.trunc(Number(v)||0));
export function supplyStatus({explainer,news={},renewable={},target,horizonDays=1}){
  const needed=int(target)*Math.max(1,int(horizonDays));
  const stock={news_eligible:int(news.eligible),news_pending:int(news.pending),renewable_eligible:int(renewable.eligible),
    curated_untried:int(explainer?.untried),curated_recoverable:int(explainer?.recoverable)};
  const approvable=Object.values(stock).reduce((a,b)=>a+b,0);
  const leads=int(news.fresh_primary),expected_from_leads=Math.floor(leads*PRIMARY_LEAD_YIELD);
  const level=needed===0||approvable>=needed?'ok':approvable===0?'empty':'low';
  return {...stock,approvable,needed,leads,expected_from_leads,level,
    alert:level==='ok'?null:{code:level==='empty'?'supply_exhausted':'supply_below_daily_target',approvable,needed,deficit:needed-approvable}};
}
