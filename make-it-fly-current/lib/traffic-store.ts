import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { TransactionSql } from "postgres";
import type { Traffic, TrafficVersion } from "./traffic";

export const trafficEnabled = () => process.env.APOGEE_TRAFFIC_ENABLED === "true";

// Declarations, not verified identities. Never persist the agent, the signal, or a test key.
const declared = /\b(?:[\w.-]*(?:bot|crawler|spider)|facebookexternalhit|GoogleOther|Google-InspectionTool|Google-Extended|ChatGPT-User|Claude-User|Perplexity-User|bingpreview|slurp|SkypeUriPreview|ia_archiver|Mediapartners-Google|FeedFetcher-Google)\b/i;
const scripted = /\b(?:HeadlessChrome|PhantomJS|Lighthouse|Puppeteer|Playwright|Selenium|curl|wget|python-requests|python-httpx|go-http-client|Scrapy|PostmanRuntime|node-fetch|undici)\b/i;
const browser = /\b(?:Chrome|Firefox|Safari|Edg|CriOS|FxiOS)\//i;

export function classifyTraffic(headers: Headers, signal: unknown = headers.get("x-apogee-context")): Traffic | undefined {
  if (!trafficEnabled()) return;
  const testKey = process.env.APOGEE_TRAFFIC_TEST_KEY;
  const supplied = headers.get("x-apogee-test");
  if (testKey && testKey.length >= 32 && supplied && supplied.length === testKey.length) {
    const a = Buffer.from(supplied), b = Buffer.from(testKey);
    if (a.length === b.length && timingSafeEqual(a,b)) return "internal";
  }
  const agent = headers.get("user-agent") || "";
  if (agent.length > 1024) return "unknown";
  if (declared.test(agent) || signal === "webdriver") return "bot";
  if (scripted.test(agent)) return "suspect";
  if (signal === "active" && browser.test(agent) &&
      headers.get("sec-fetch-site") === "same-origin" && headers.get("sec-fetch-mode") === "cors" &&
      headers.get("sec-fetch-dest") === "empty") return "human";
  return "unknown";
}

type Counter = {page:string; event:string; target:string; device:string; item?:string; count?:number};

// Same transaction and calendar day as the original counter. The four mirrors
// inherit the source checks, including opening-only and protected screens.
export async function recordTraffic(tx:TransactionSql, version:TrafficVersion, rows:Counter[], traffic?:Traffic) {
  if (!traffic) return;
  const grouped = new Map<string,Counter>();
  for (const {page,event,target,device,item,count=1} of rows) {
    const key = JSON.stringify([page,item,device,event,target]);
    grouped.set(key,{page,item,event,target,device,count:(grouped.get(key)?.count ?? 0)+count});
  }
  const json = JSON.stringify([...grouped.values()]);
  if (version===1) {
    await tx`delete from apogee_traffic_v1 where day < (now() at time zone 'America/Sao_Paulo')::date-89`;
    await tx`insert into apogee_traffic_v1(day,page,device,event,target,traffic,count)
      select (now() at time zone 'America/Sao_Paulo')::date,page,device,event,target,${traffic},count
      from jsonb_to_recordset(${json}::text::jsonb) as r(page text,device text,event text,target text,count bigint)
      order by page,device,event,target on conflict(day,page,device,event,target,traffic)
      do update set count=apogee_traffic_v1.count+excluded.count`;
  } else if (version===2) {
    await tx`delete from apogee_traffic_v2 where day < (now() at time zone 'America/Sao_Paulo')::date-89`;
    await tx`insert into apogee_traffic_v2(day,page,device,event,target,traffic,count)
      select (now() at time zone 'America/Sao_Paulo')::date,page,device,event,target,${traffic},count
      from jsonb_to_recordset(${json}::text::jsonb) as r(page text,device text,event text,target text,count bigint)
      order by page,device,event,target on conflict(day,page,device,event,target,traffic)
      do update set count=apogee_traffic_v2.count+excluded.count`;
  } else if (version===3) {
    await tx`delete from apogee_traffic_v3 where day < (now() at time zone 'America/Sao_Paulo')::date-89`;
    await tx`insert into apogee_traffic_v3(day,page,item,device,event,target,traffic,count)
      select (now() at time zone 'America/Sao_Paulo')::date,page,item,device,event,target,${traffic},count
      from jsonb_to_recordset(${json}::text::jsonb) as r(page text,item text,device text,event text,target text,count bigint)
      order by page,item,device,event,target on conflict(day,page,item,device,event,target,traffic)
      do update set count=apogee_traffic_v3.count+excluded.count`;
  } else {
    await tx`delete from apogee_traffic_v4 where day < (now() at time zone 'America/Sao_Paulo')::date-89`;
    await tx`insert into apogee_traffic_v4(day,page,device,event,target,traffic,count)
      select (now() at time zone 'America/Sao_Paulo')::date,page,device,event,target,${traffic},count
      from jsonb_to_recordset(${json}::text::jsonb) as r(page text,device text,event text,target text,count bigint)
      order by page,device,event,target on conflict(day,page,device,event,target,traffic)
      do update set count=apogee_traffic_v4.count+excluded.count`;
  }
}
