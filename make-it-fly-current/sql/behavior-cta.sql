-- Apply separately after behavior-grok-offer.sql. No change to identities or storage keys.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $migration$
DECLARE pages text; events text;
BEGIN
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT pages FROM pg_constraint
    WHERE conrelid='public.apogee_behavior_daily'::regclass AND conname='apogee_behavior_daily_page_check';
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT events FROM pg_constraint
    WHERE conrelid='public.apogee_behavior_daily'::regclass AND conname='apogee_behavior_daily_check';
  IF strpos(events,'grok_static') = 0 THEN RAISE EXCEPTION 'Missing offer migration'; END IF;
  IF strpos(events,'reading_start') = 0 THEN
    EXECUTE format($sql$
      ALTER TABLE public.apogee_behavior_daily
        DROP CONSTRAINT apogee_behavior_daily_page_check,
        ADD CONSTRAINT apogee_behavior_daily_page_check CHECK ((%s) OR page IN ('out_of_office','benefits_public','event_live','member_events','member_learning','event_page','member_benefits','member_toolbox')),
        DROP CONSTRAINT apogee_behavior_daily_check,
        ADD CONSTRAINT apogee_behavior_daily_check CHECK (
          (page NOT IN ('out_of_office','benefits_public','event_live','member_events') AND (%s)) OR
          (page IN ('out_of_office','benefits_public','event_live','member_events','member_learning','event_page','member_benefits','member_toolbox') AND (
            (event='page_view' AND target='view') OR
            (event='scroll_depth' AND target IN ('25','50','75','100')) OR
            (event='engaged_time' AND target IN ('15s','30s','60s'))
          )) OR
          (page='event_page' AND event='action' AND target IN ('event_online_selected','event_workshop_selected','event_luma_opened')) OR
          (event='navigation' AND page <> 'grok_offer' AND target IN ('event_page','member_benefits','member_toolbox','member_learning')) OR
          (page NOT IN ('login','signup','password_recovery','privacy','terms') AND (
            (event IN ('reading_start','reading_action') AND target='view') OR
            (event IN ('zone_view','zone_pause','last_zone','last_quiet') AND target IN (
              'opening','creation','resources','integrations','partners','collection','events','footer','guide','plans','free',
              'annual','benefits','team','demo','about','contents','faq','offer','registration','workshop','schedule',
              'instructions','highlight','waitlist','experience','trail','manifesto','hosts','photos','body'
            )) OR
            (event IN ('cta_view','cta_click') AND target IN (
              'home_join','home_signup','home_member','star','toolbox','track','radar','perks','hackathons','sample',
              'connect','copy_prompt','collection','item','codex','ooo','top_free','top_annual','test','guide_plan',
              'free_plan','choose_annual','pay','buy','included','contents','faq_delivery','faq_cost','faq_video',
              'faq_coding','faq_membership','faq_access','interest','waitlist','online','workshop','register','watch',
              'tickets','schedule','apply','form','save','official','calendar','alert','series','plans','join','login',
              'community','member','course','main','secondary','checkout'
            ))
          ))
        )
    $sql$,pages,events);
  END IF;
END;
$migration$;
COMMIT;
