-- Model-level counters only. No URL, account key or private item dimension.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.apogee_page_daily (
  day date NOT NULL,
  page text NOT NULL,
  device text NOT NULL CHECK (device IN ('mobile','desktop')),
  event text NOT NULL CHECK (event IN ('view','reading','scrollable','depth','focus','present','section','pause','last','quiet',
    'exposure','click','assisted','goal_seen','goal','any_click','navigation','arrival')),
  target text NOT NULL CHECK (target ~ '^[a-zA-Z0-9_.]{1,48}$'),
  count bigint NOT NULL CHECK(count>0),
  CHECK (page IN ('P002','P003','P005','P006','P009','P012','P013','P014','P015','P016','P018','P019','P020','P029','P030','P034','P037','P039','P046','P047','P052','P054','P055','P056','P063','P066','P067','P068','P069')
    OR (page IN ('P023','P025','P031','P032','P038','P049','P050','P057','P065')
      AND event='view' AND target='page')),
  PRIMARY KEY(page,day,device,event,target)
);
CREATE INDEX apogee_page_window ON public.apogee_page_daily(day,event,page);
REVOKE ALL ON public.apogee_page_daily FROM PUBLIC;
COMMIT;
