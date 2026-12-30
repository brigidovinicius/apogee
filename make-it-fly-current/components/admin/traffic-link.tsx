import Link from "next/link";
import { trafficQuery } from "@/lib/admin/traffic-report";
import type { Selection } from "@/lib/admin/behavior-scope";

export function TrafficLink({filter,item="",legacy=false}:{filter:Selection;item?:string;legacy?:boolean}){
  if(process.env.APOGEE_TRAFFIC_ENABLED!=="true")return null;
  return <Link prefetch={false} data-ap-button="secondary"
    href={"/admin/comportamento?"+trafficQuery(filter,legacy,item)+"#trafego"}>Comparar humanos e bots</Link>;
}
