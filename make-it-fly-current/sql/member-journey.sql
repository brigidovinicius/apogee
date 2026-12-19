-- Separate approval from aggregate counters. Private web owner only.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.member_journey_permission (
  user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  grant_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  notice text NOT NULL DEFAULT 'member-v1' CHECK (notice='member-v1'),
  allowed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.member_journey_reading (
  permission_id uuid NOT NULL REFERENCES public.member_journey_permission(grant_id) ON DELETE CASCADE,
  view_id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision BETWEEN 1 AND 10000),
  page text NOT NULL CHECK (page IN ('home','annual_offer','annual_summary','grok_offer','store','event_page',
    'event_live','out_of_office','makeitfly','makeitfly_application','radar_list','radar_detail','radar_saved',
    'radar_calendar','radar_access','competitions','calendars','calendar_detail','collections','collection_detail',
    'blog_list','blog_article','gallery','community','benefits_public','member_benefits','member_learning','member_toolbox','member_events')),
  seconds integer NOT NULL CHECK (seconds BETWEEN 0 AND 7200),
  depth integer NOT NULL CHECK (depth BETWEEN 0 AND 100),
  path text[] NOT NULL, pauses text[] NOT NULL, impressions text[] NOT NULL, clicks text[] NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (permission_id, view_id),
  CHECK (cardinality(path)<=40 AND cardinality(pauses)<=40 AND cardinality(impressions)<=40 AND cardinality(clicks)<=40),
  CHECK ((path || pauses) <@ ARRAY['opening','creation','resources','integrations','partners','collection','events','footer',
    'guide','plans','free','annual','benefits','team','demo','about','contents','faq','offer','registration','workshop',
    'schedule','instructions','highlight','waitlist','experience','trail','manifesto','hosts','photos','body']::text[]),
  CHECK (clicks <@ impressions AND impressions <@ ARRAY['home_join','home_signup','home_member','star','toolbox','track',
    'radar','perks','hackathons','sample','connect','copy_prompt','collection','item','codex','ooo','top_free','top_annual',
    'test','guide_plan','free_plan','choose_annual','pay','buy','included','contents','faq_delivery','faq_cost','faq_video',
    'faq_coding','faq_membership','faq_access','interest','waitlist','online','workshop','register','watch','tickets',
    'schedule','apply','form','save','official','calendar','alert','series','plans','join','login','community','member',
    'course','main','secondary','checkout']::text[])
);
CREATE INDEX member_journey_recent ON public.member_journey_reading(permission_id, started_at DESC);
CREATE INDEX member_journey_expiry ON public.member_journey_reading(started_at);
REVOKE ALL ON public.member_journey_permission, public.member_journey_reading FROM PUBLIC;
ALTER TABLE public.member_profile_access DROP CONSTRAINT member_profile_access_area_check,
  ADD CONSTRAINT member_profile_access_area_check CHECK (area IN ('profile','radar','attendance','album','image','confirm','unconfirm','journey'));
COMMIT;
