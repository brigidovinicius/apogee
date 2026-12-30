-- Run once after behavior-interactions.sql. Preserve existing counts and keys.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.apogee_traffic_v1 (
  LIKE public.apogee_behavior_daily INCLUDING CONSTRAINTS,
  traffic text NOT NULL CHECK (traffic IN ('bot','suspect','human','unknown','internal')),
  PRIMARY KEY(day,page,device,event,target,traffic)
);
REVOKE ALL ON public.apogee_traffic_v1 FROM PUBLIC;
CREATE TABLE public.apogee_traffic_v2 (
  LIKE public.apogee_behavior_pilot_daily INCLUDING CONSTRAINTS,
  traffic text NOT NULL CHECK (traffic IN ('bot','suspect','human','unknown','internal')),
  PRIMARY KEY(day,page,device,event,target,traffic)
);
REVOKE ALL ON public.apogee_traffic_v2 FROM PUBLIC;
CREATE TABLE public.apogee_traffic_v3 (
  LIKE public.apogee_content_daily INCLUDING CONSTRAINTS,
  traffic text NOT NULL CHECK (traffic IN ('bot','suspect','human','unknown','internal')),
  PRIMARY KEY(day,page,item,device,event,target,traffic)
);
REVOKE ALL ON public.apogee_traffic_v3 FROM PUBLIC;
CREATE TABLE public.apogee_traffic_v4 (
  LIKE public.apogee_page_daily INCLUDING CONSTRAINTS,
  traffic text NOT NULL CHECK (traffic IN ('bot','suspect','human','unknown','internal')),
  PRIMARY KEY(day,page,device,event,target,traffic)
);
REVOKE ALL ON public.apogee_traffic_v4 FROM PUBLIC;
CREATE VIEW public.apogee_traffic_daily AS
  SELECT 1 AS version,day,page,''::text AS item,device,event,target,traffic,count FROM public.apogee_traffic_v1
  UNION ALL
  SELECT 2 AS version,day,page,''::text AS item,device,event,target,traffic,count FROM public.apogee_traffic_v2
  UNION ALL
  SELECT 3 AS version,day,page,item,device,event,target,traffic,count FROM public.apogee_traffic_v3
  UNION ALL
  SELECT 4 AS version,day,page,''::text AS item,device,event,target,traffic,count FROM public.apogee_traffic_v4;
REVOKE ALL ON public.apogee_traffic_daily FROM PUBLIC;
COMMIT;
