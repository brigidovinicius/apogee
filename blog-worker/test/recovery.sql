-- Run only in a fresh, isolated cluster after migrations. Fixtures contain no real posts.
BEGIN;
SET LOCAL TIME ZONE 'America/Sao_Paulo';
DO $test$
BEGIN
 ASSERT NOT EXISTS(SELECT 1 FROM public.blog_post);
 ASSERT blog_worker.recovery_capacity(current_date)=10;
 BEGIN
  UPDATE blog_worker.publication_policy SET recovery_goal=191,recovery_start=current_date,recovery_reference='Rejected oversize test authorization',daily_batch_starts_on=current_date,daily_batch_authorization_reference='Synthetic test of daily batch';
  RAISE EXCEPTION 'accepted invalid recovery';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $test$;
UPDATE blog_worker.control SET paused=false;
UPDATE blog_worker.publication_policy SET enabled=true,starts_on=current_date-60,intake_not_before=now()-interval '60 days',
 authorization_reference='Synthetic schedule authorization',daily_batch_starts_on=current_date-60,
 daily_batch_authorization_reference='Synthetic daily batch authorization',
 recovery_goal=190,recovery_start=current_date-38,recovery_reference='Synthetic bounded recovery authorization';
DO $test$
BEGIN
 ASSERT blog_worker.recovery_capacity(current_date-39)=10;
 ASSERT blog_worker.recovery_capacity(current_date)=15;
 ASSERT blog_worker.schedule_automatic_publication()->>'reason'='waiting_for_eligible_article';
 ASSERT NOT EXISTS(SELECT 1 FROM blog_worker.publication_receipt);
END $test$;
-- Use a test-only receipt fixture to exercise the counter without billing or publishing.
ALTER TABLE blog_worker.publication_receipt DISABLE TRIGGER ALL;
INSERT INTO blog_worker.publication_receipt(candidate_id,post_id,dossier_revision,dossier_hash,content_hash,comparison_attempt_id,text_attempt_id,image_attempt_id,topic,scheduled_at,publication_day,authorization_reference,cadence)
SELECT n::text,n,1,'test','test',gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'technology',
 current_date-38+(n-1)/15+time '10:00',current_date-38+(n-1)/15,'Synthetic authority for testing','daily_batch'
 FROM generate_series(1,37*15+13) n;
DO $test$
BEGIN
 ASSERT blog_worker.recovery_capacity(current_date)=12;
 ASSERT blog_worker.recovery_capacity(current_date-1)=15;
END $test$;
INSERT INTO blog_worker.publication_receipt(candidate_id,post_id,dossier_revision,dossier_hash,content_hash,comparison_attempt_id,text_attempt_id,image_attempt_id,topic,scheduled_at,publication_day,authorization_reference,cadence)
SELECT n::text,n,1,'test','test',gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'technology',current_date-1+time '10:00',current_date-1,'Synthetic authority for testing','daily_batch' FROM generate_series(569,570) n;
ALTER TABLE blog_worker.publication_receipt ENABLE TRIGGER ALL;
DO $test$
BEGIN
 ASSERT blog_worker.recovery_capacity(current_date)=10;
 ASSERT blog_worker.schedule_automatic_publication()->>'reason'='waiting_for_complete_morning_batch';
END $test$;
ROLLBACK;
SELECT 'recovery bounds passed';
