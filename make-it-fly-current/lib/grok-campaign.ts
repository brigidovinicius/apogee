// Only public ad identifiers. Never copy the query string to Stripe or the database.
export const metaParams = "utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.id}}&utm_term={{adset.id}}&utm_content={{ad.id}}";
const sources = ["fb","ig","msg","an","facebook","instagram","meta","threads","th"];
export const validAdId = (v:unknown):v is string => typeof v === "string" && /^[1-9][0-9]{4,23}$/.test(v);
export const validClick = (v:unknown):v is string => typeof v==="string" && /^[A-Za-z0-9_-]{12,500}$/.test(v);
export type Source = { source:string; ad:string; campaign:string|null; adset:string|null; click:string|null };
export const validSource = (v:unknown):v is string => typeof v==="string" && sources.includes(v);
export function campaignFrom(search:string):Source|null {
  const q=new URLSearchParams(search);
  if ([...q.keys()].some(k=>/token|invite|convite|secret|password|senha|signature|session|email|code|grant|preview/i.test(k))) return null;
  const get=(k:string)=>q.getAll(k).length===1?q.get(k):null;
  function id(key:string,utm:string){
    const v=q.has(key)?get(key):get(utm);
    return validAdId(v)?v:null;
  }
  const source=get("utm_source")?.toLowerCase();
  const ad=id("ad_id","utm_content");
  if(!validSource(source) || !ad || !["paid_social","paid","cpc"].includes(get("utm_medium")??""))return null;
  const click=get("fbclid");
  return {source,ad,campaign:id("campaign_id","utm_campaign"),adset:id("adset_id","utm_term"),click:validClick(click)?click:null};
}
