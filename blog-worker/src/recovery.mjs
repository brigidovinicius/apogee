import {focusPool} from '../../make-it-fly-current/lib/blog/editorial-plan.mjs';

// The DB computes the remaining allocation from durable, unique receipts.
// The editorial guard remains independent of provider budgets and grant checks.
export function room(cap,usage,topic){
  if(!Number.isInteger(cap)||cap<11||cap>15)return false;
  const key=focusPool(topic),limit={tecnologia:6,ia:5,negocios:4}[key];
  if(!limit)return false;
  const count=(rows,k)=>rows.reduce((n,r)=>n+Number(r[k]??0),0);
  const desk=usage.filter(row=>focusPool(row)===key);
  return count(usage,'day')<cap&&count(usage,'week')<105&&count(desk,'day')<limit&&count(desk,'week')<limit*7;
}
export async function capacity(tx){
  const [exists]=await tx`select to_regprocedure('blog_worker.recovery_capacity(date)') is not null as ready`;
  if(!exists?.ready)return 10;
  const [row]=await tx`select blog_worker.recovery_capacity(
    (now() at time zone 'America/Sao_Paulo')::date+
    case when extract(hour from now() at time zone 'America/Sao_Paulo')>=first_hour then 1 else 0 end
  ) as cap from blog_worker.publication_policy where singleton and enabled`;
  return Number.isInteger(row?.cap)&&row.cap>10&&row.cap<=15?row.cap:10;
}
