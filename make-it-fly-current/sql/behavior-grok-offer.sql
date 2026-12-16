-- Standalone, after the existing behavior migrations. No new columns or grants.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $migration$
DECLARE
  pages text;
  events text;
BEGIN
  SELECT pg_get_expr(conbin, conrelid) INTO STRICT pages
    FROM pg_constraint WHERE conrelid = 'public.apogee_behavior_daily'::regclass
    AND conname = 'apogee_behavior_daily_page_check' AND contype = 'c';
  SELECT pg_get_expr(conbin, conrelid) INTO STRICT events
    FROM pg_constraint WHERE conrelid = 'public.apogee_behavior_daily'::regclass
    AND conname = 'apogee_behavior_daily_check' AND contype = 'c';

  IF strpos(pages, 'grok_offer') = 0 THEN
    EXECUTE format($sql$
      ALTER TABLE public.apogee_behavior_daily
        DROP CONSTRAINT apogee_behavior_daily_page_check,
        ADD CONSTRAINT apogee_behavior_daily_page_check CHECK ((%s) OR page = 'grok_offer'),
        DROP CONSTRAINT apogee_behavior_daily_check,
        ADD CONSTRAINT apogee_behavior_daily_check CHECK (
          (page <> 'grok_offer' AND (%s)) OR
          (page = 'grok_offer' AND (
            (event = 'page_view' AND target = 'view') OR
            (event = 'scroll_depth' AND target IN ('25','50','75','100')) OR
            (event = 'engaged_time' AND target IN ('15s','30s','60s')) OR
            (event IN ('grok_view','grok_click','grok_static')
              AND target IN ('hero','team','demo','about','contents','offer','faq','footer')) OR
            (event IN ('grok_view','grok_click') AND target IN ('buy_header','buy_hero','buy_card')) OR
            (event = 'grok_view' AND target = 'unavailable') OR
            (event = 'grok_click' AND target IN ('buy_any','subscriber','module_agents','module_setup','module_examples',
              'faq_delivery','faq_cost','faq_video','faq_coding','faq_membership','faq_access'))
          ))
        )
    $sql$, pages, events);
  ELSIF strpos(events, 'grok_static') = 0 THEN
    RAISE EXCEPTION 'Incomplete Grok offer constraints';
  END IF;
END;
$migration$;
COMMIT;
