-- Apply once, after behavior-pilot.sql, behavior-content.sql and behavior-pages.sql,
-- before serving the new web client. No backfill or modification of existing rows.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.apogee_behavior_pilot_daily
  DROP CONSTRAINT apogee_behavior_pilot_daily_event_check,
  ADD CONSTRAINT apogee_behavior_pilot_daily_event_check CHECK (event IN (
    'view','reading','scrollable','depth','focus','section','pause','last','quiet','present',
    'exposure','click','assisted','goal_seen','goal','any_click','navigation','arrival','signal','attempt','repeat'));
ALTER TABLE public.apogee_content_daily
  DROP CONSTRAINT apogee_content_daily_event_check,
  ADD CONSTRAINT apogee_content_daily_event_check CHECK (event IN (
    'view','reading','scrollable','depth','focus','present','section','pause','last','quiet',
    'exposure','click','assisted','goal_seen','goal','any_click','navigation','arrival','repeat'));
ALTER TABLE public.apogee_page_daily
  DROP CONSTRAINT apogee_page_daily_event_check,
  ADD CONSTRAINT apogee_page_daily_event_check CHECK (event IN (
    'view','reading','scrollable','depth','focus','present','section','pause','last','quiet',
    'exposure','click','assisted','goal_seen','goal','any_click','navigation','arrival','repeat','result')),
  ADD CONSTRAINT apogee_page_daily_result_check CHECK (event <> 'result' OR
    (page IN ('P006','P019','P020','P052','P054','P056') AND
     target IN ('save.ok','save.error','save.redirect','remove.ok','remove.error','remove.redirect')));
COMMIT;
