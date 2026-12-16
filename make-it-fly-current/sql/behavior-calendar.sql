-- Separate database gate. Apply after the existing behavior migrations.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $migration$
DECLARE
  existing_check text;
BEGIN
  SELECT pg_get_expr(conbin, conrelid)
    INTO STRICT existing_check
    FROM pg_constraint
    WHERE conrelid = 'public.apogee_behavior_daily'::regclass
      AND conname = 'apogee_behavior_daily_check'
      AND contype = 'c';

  IF strpos(existing_check, 'signup_confirmed') = 0 THEN
    EXECUTE format(
      'ALTER TABLE public.apogee_behavior_daily
        DROP CONSTRAINT apogee_behavior_daily_check,
        ADD CONSTRAINT apogee_behavior_daily_check CHECK ((%s)
          OR (page = ''signup'' AND event = ''action'' AND target IN (''signup_started'', ''signup_confirmed''))
          OR (page = ''annual_offer'' AND event = ''section_view'' AND target IN (''guide_sample'', ''plans_view''))
          OR (page IN (''radar_list'', ''radar_detail'', ''radar_saved'', ''radar_calendar'', ''calendar_detail'')
              AND event = ''action'' AND target = ''save_confirmed''))',
      existing_check
    );
  END IF;
END;
$migration$;

COMMIT;
