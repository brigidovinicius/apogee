// Only public ad identifiers. Never copy the query string to Stripe or the database.
export const metaParams = "utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.id}}&utm_term={{adset.id}}&utm_content={{ad.id}}";
export const grokDataset = "1049371631565476";
const sources = ["fb","ig","msg","an","facebook","instagram","meta","threads","th"];
export const validAdId = (v:unknown):v is string => typeof v === "string" && /^[1-9][0-9]{4,23}$/.test(v);
export const validClick = (v:unknown):v is string => typeof v==="string" && /^[A-Za-z0-9_-]{12,500}$/.test(v);
export type Source = { source:string; ad:string; campaign:string|null; adset:string|null; click:string|null };
export const validSource = (v:unknown):v is string => typeof v==="string" && sources.includes(v);
export function campaignFrom(search:string):Source|null {
  const q=new URLSearchParams(search);
  if ([...q.keys()].some(k=>/token|invite|convite|secret|password|senha|signature|session|email|code|grant|preview/i.test(k))) return null;
  for(const key of ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id","ad_id","campaign_id","adset_id","fbclid"])
    if(q.getAll(key).length>1)return null;
  for(const [key,utm] of [["ad_id","utm_content"],["campaign_id","utm_campaign"],["adset_id","utm_term"]])
    if(q.has(key) && q.has(utm) && q.get(key)!==q.get(utm))return null;
  const get=(k:string)=>q.getAll(k).length===1?q.get(k):null;
  function id(key:string,utm:string){
    const v=q.has(key)?get(key):get(utm);
    return validAdId(v)?v:null;
  }
  const placement=get("utm_source")?.toLowerCase();
  // Payment attribution only supports the fixed platform names in grok_ad_order.
  // Keep the campaign and creative for WhatsApp links in the generic Meta bucket.
  const source=placement==="wa" || placement==="whatsapp" ? "meta" : placement;
  const ad=id("ad_id","utm_content");
  if(q.has("utm_id") && get("utm_id")!==id("campaign_id","utm_campaign"))return null;
  if(!validSource(source) || !ad || !["paid_social","paid","cpc"].includes(get("utm_medium")??""))return null;
  const click=get("fbclid");
  return {source,ad,campaign:id("campaign_id","utm_campaign"),adset:id("adset_id","utm_term"),click:validClick(click)?click:null};
}

// Only the two public variations of this test can become aggregate categories.
// No raw query string, click identifier or ad identifier in the analytics payload.
export const grokVariants = ["E14", "R01"] as const;
export type GrokVariant = typeof grokVariants[number];
export function grokVariant(source: {campaign:string|null; adset:string|null; ad:string|null} | null) {
  if (source?.campaign !== "120255963219660790" || source.adset !== "120255963219670790") return null;
  if (source.ad === "120255963219650790") return "E14";
  if (source.ad === "120255963219640790") return "R01";
  return null;
}

// Public payment-link editions, identical for everyone opening the same offer.
// Never accept a reference from the landing page as a checkout parameter.
const editions = {E14:"apogee_r2_E14", R01:"apogee_r2_R01"} as const;
export function offerFromReference(ref?:string|null) {
  return grokVariants.find(key=>editions[key]===ref) ?? null;
}
export function offerLink(url:`https://${string}`, query:Record<string,string|string[]|undefined>):`https://${string}` {
  const params=new URLSearchParams();
  for (const [key,value] of Object.entries(query)) {
    if (typeof value==="string") params.append(key,value);
    else if (value) for (const item of value) params.append(key,item);
  }
  const variant=grokVariant(campaignFrom(params.toString()));
  return variant ? `${url}?client_reference_id=${editions[variant]}` : url;
}
export function saleVariant(row:{campaign:string|null; adset:string|null; ad:string|null; offer_code:GrokVariant|null}) {
  return row.ad ? grokVariant(row) : row.offer_code;
}
export const grokStages: Record<string,string> = {
  "view.page": "Abertura", "section.demo": "Simulação vista", "section.contents": "Módulos vistos",
  "section.about": "Exemplo da Rosa", "section.offer": "Preço visto", "section.faq": "Dúvidas vistas", "click.offer.buy": "Comprar",
};
// Secondary actions are available in the daily CSV without widening the summary.
const interactions = {
  "click.demo.uber":"Corrida", "click.demo.facebook":"Publicação", "click.demo.ifood":"Almoço",
  "click.demo.agenda":"Agenda", "click.demo.avatar":"Agente", "click.demo.interval":"Intervalo",
  "click.faq.cost":"Custos", "click.faq.delivery":"Entrega", "click.faq.video":"Vídeos",
  "click.faq.coding":"Programação", "click.faq.membership":"Assinatura", "click.faq.access":"Acesso",
  "click.faq.tool":"Ferramenta", "click.faq.pricing":"Planos", "click.faq.offer":"Oferta nas dúvidas",
  "click.menu.demo":"Demonstração no menu", "click.menu.contents":"Curso no menu",
  "click.menu.offer":"Oferta no menu", "click.menu.faq":"Dúvidas no menu",
  "click.demo.start":"Testar conversa", "click.demo.offer":"Oferta na demonstração",
};
export const grokSignals = Object.fromEntries(grokVariants.flatMap(variant =>
  Object.entries({...grokStages,...interactions}).map(([key, label]) => [variant+"."+key, variant+" · "+label])));
