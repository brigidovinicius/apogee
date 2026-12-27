-- No activation on migration. Only the owner can opt into a dated, bounded recovery.
ALTER TABLE blog_worker.publication_policy
 ADD COLUMN recovery_start date,
 ADD COLUMN recovery_goal integer,
 ADD COLUMN recovery_reference text,
 ADD CONSTRAINT bounded_recovery CHECK (
   (recovery_start IS NULL AND recovery_goal IS NULL AND recovery_reference IS NULL) OR
   (recovery_start IS NOT NULL AND daily_batch_starts_on IS NOT NULL AND recovery_start>=daily_batch_starts_on
    AND recovery_goal IS NOT NULL AND recovery_goal BETWEEN 1 AND 190
    AND recovery_reference IS NOT NULL AND length(trim(recovery_reference))>=20));

CREATE FUNCTION blog_worker.recovery_capacity(target_day date) RETURNS integer
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 WITH per_day AS (
   SELECT r.publication_day, greatest(count(*)::int-10,0) extras
   FROM blog_worker.publication_receipt r JOIN blog_worker.publication_policy p ON p.singleton
   WHERE r.publication_day>=p.recovery_start AND r.cadence='daily_batch' AND r.publication_day<>target_day
   GROUP BY r.publication_day
 )
 SELECT coalesce((SELECT 10+least(5,greatest(0,p.recovery_goal-coalesce((SELECT sum(extras)::integer FROM per_day),0)))
    FROM blog_worker.publication_policy p WHERE p.singleton AND p.enabled AND target_day>=p.recovery_start
    AND target_day>=p.daily_batch_starts_on),10);
$$;
-- Invoker privileges, no write access or new access to private tables.

CREATE OR REPLACE FUNCTION blog_worker.schedule_next_automatic_publication(batch_day date) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE policy blog_worker.publication_policy; c blog_worker.candidate; p public.blog_post;
 d blog_worker.dossier_version; j blog_worker.image_job; m public.blog_media;
 t blog_worker.attempt; i blog_worker.attempt; comparison blog_worker.attempt;
 generated jsonb; selected_topic text; topic_cap integer; at_time timestamptz;
 max_posts integer; target_day date; slot timestamptz; occupied timestamptz[]; offset_day integer; remaining integer; available integer; cadence text;
BEGIN
 PERFORM singleton FROM blog_worker.control WHERE singleton AND NOT paused FOR UPDATE;
 IF NOT FOUND THEN RETURN '{"status":"blocked","reason":"paused"}'::jsonb; END IF;
 at_time:=clock_timestamp();
 SELECT * INTO policy FROM blog_worker.publication_policy WHERE singleton;
 IF NOT policy.enabled THEN RETURN '{"status":"disabled"}'::jsonb; END IF;
 IF (at_time AT TIME ZONE 'America/Sao_Paulo')::date<policy.starts_on THEN RETURN '{"status":"waiting","reason":"publication_start_day"}'::jsonb; END IF;
 FOR c IN SELECT candidate.* FROM blog_worker.candidate candidate JOIN public.blog_post post ON post.id=candidate.post_id
   WHERE candidate.status='draft' AND candidate.reason='human_review_required' AND post.status='draft'
     AND post.created_at>=policy.intake_not_before AND post.created_at>=policy.starts_on::timestamp AT TIME ZONE 'America/Sao_Paulo'
     AND NOT EXISTS(SELECT 1 FROM blog_worker.publication_receipt r WHERE r.candidate_id=candidate.id)
   ORDER BY post.created_at,post.id LIMIT 50
 LOOP
   SELECT * INTO p FROM public.blog_post WHERE id=c.post_id FOR UPDATE;
   SELECT * INTO d FROM blog_worker.dossier_version WHERE candidate_id=c.id ORDER BY revision DESC LIMIT 1;
   SELECT * INTO j FROM blog_worker.image_job WHERE candidate_id=c.id;
   SELECT * INTO m FROM public.blog_media WHERE id=p.cover_media_id AND post_id=p.id;
   SELECT * INTO t FROM blog_worker.attempt WHERE candidate_id=c.id AND kind='text' AND state='confirmed' AND reason IS NULL ORDER BY finished_at DESC LIMIT 1;
   SELECT * INTO i FROM blog_worker.attempt WHERE candidate_id=c.id AND kind='image' AND state='confirmed' AND reason IS NULL ORDER BY finished_at DESC LIMIT 1;
   SELECT * INTO comparison FROM blog_worker.attempt WHERE id=d.comparison_attempt_id;
   selected_topic:=CASE WHEN d.document->>'category'='negocios' THEN 'business' WHEN d.document->>'category'='tecnologia' THEN CASE WHEN d.document->>'subcategory'='ia' THEN 'ai' ELSE 'technology' END END;
   IF selected_topic IS NULL OR d.source_hash IS DISTINCT FROM c.evidence_hash OR d.assessment->>'eligible' IS DISTINCT FROM 'true'
     OR d.assessment->>'comparison_verified' IS DISTINCT FROM 'true' OR coalesce((d.assessment->>'percentage')::numeric,0)<90
     OR comparison.id IS NULL OR comparison.kind<>'comparison' OR comparison.state<>'confirmed' OR comparison.reason IS NOT NULL
     OR blog_worker.valid_generation_receipt(comparison.id) IS DISTINCT FROM true OR comparison.finished_at<at_time-interval '48 hours'
     OR blog_worker.valid_text_receipt(t.id) IS DISTINCT FROM true
     OR t.dossier_revision IS DISTINCT FROM d.revision OR t.dossier_hash IS DISTINCT FROM d.document_hash
     OR t.day<policy.starts_on OR t.created_at<policy.intake_not_before OR t.finished_at<at_time-interval '48 hours'
     OR blog_worker.valid_generation_receipt(i.id) IS DISTINCT FROM true
     OR j.state IS DISTINCT FROM 'completed' OR j.media_id IS DISTINCT FROM p.cover_media_id OR m.id IS NULL
     OR m.alt IS DISTINCT FROM j.alt OR m.caption IS DISTINCT FROM j.caption
     OR coalesce(length(m.alt),0)<3 OR coalesce(length(m.caption),0)<10 OR position('Apogee' IN m.caption)=0
     OR position('inteligência artificial' IN m.caption)=0 OR octet_length(m.image)<100
     OR p.revision<>j.expected_revision+1 OR p.published_at IS NOT NULL OR p.scheduled_at IS NOT NULL
     OR NOT p.seo_noindex OR p.video_url IS NOT NULL OR coalesce(length(p.seo_title),0) NOT BETWEEN 10 AND 70
     OR coalesce(length(p.seo_description),0) NOT BETWEEN 40 AND 160
     OR EXISTS(SELECT 1 FROM blog_worker.attempt WHERE candidate_id=c.id AND state IN ('reserved','unknown'))
     OR EXISTS(SELECT 1 FROM blog_worker.post_review WHERE post_id=p.id) THEN CONTINUE; END IF;
   generated:=c.artifact->'generated_post';
   IF generated IS NULL OR generated->>'title' IS DISTINCT FROM p.title OR generated->>'excerpt' IS DISTINCT FROM p.excerpt
     OR generated->>'body' IS DISTINCT FROM p.body OR generated->>'category' IS DISTINCT FROM p.category
     OR generated->>'slug' IS DISTINCT FROM p.slug OR generated->>'seo_title' IS DISTINCT FROM p.seo_title
     OR generated->>'seo_description' IS DISTINCT FROM p.seo_description THEN CONTINUE; END IF;
   topic_cap:=CASE WHEN selected_topic='technology' THEN 4 ELSE 3 END; slot:=NULL;
   FOR offset_day IN 0..1 LOOP
     target_day:=(at_time AT TIME ZONE 'America/Sao_Paulo')::date+offset_day;
     IF batch_day IS NOT NULL AND target_day<>batch_day THEN CONTINUE; END IF;
     max_posts:=blog_worker.recovery_capacity(target_day);
     topic_cap:=CASE WHEN max_posts>10 THEN CASE selected_topic WHEN 'technology' THEN 6 WHEN 'ai' THEN 5 ELSE 4 END ELSE CASE selected_topic WHEN 'technology' THEN 4 ELSE 3 END END;
     IF (SELECT count(*) FROM blog_worker.publication_receipt WHERE publication_day=target_day)>=max_posts
       OR (SELECT count(*) FROM blog_worker.publication_receipt r WHERE r.publication_day=target_day AND r.topic=selected_topic)>=topic_cap
       OR (SELECT count(*) FROM blog_worker.publication_receipt WHERE date_trunc('week',publication_day::timestamp)=date_trunc('week',target_day::timestamp))>=(CASE WHEN policy.recovery_start IS NOT NULL AND target_day>=policy.recovery_start THEN 105 ELSE 70 END) THEN CONTINUE; END IF;
     IF target_day>=policy.daily_batch_starts_on THEN
       IF batch_day IS NULL THEN CONTINUE; END IF;
       slot:=(target_day+make_interval(hours=>policy.first_hour)) AT TIME ZONE 'America/Sao_Paulo';
       IF slot<=clock_timestamp() THEN slot:=NULL; CONTINUE; END IF;
       cadence:='daily_batch';
       EXIT;
     END IF;
     IF batch_day IS NOT NULL THEN CONTINUE; END IF;
     SELECT coalesce(array_agg(scheduled_at),'{}'::timestamptz[]) INTO occupied FROM blog_worker.publication_receipt WHERE publication_day=target_day;
     cadence:='hourly';
     slot:=blog_worker.hourly_publication_slot(at_time,target_day,policy.first_hour,policy.last_hour,occupied);
     IF offset_day=0 AND policy.catch_up_enabled AND target_day>=policy.catch_up_starts_on THEN
       SELECT 10-count(*) INTO remaining FROM blog_worker.publication_receipt WHERE publication_day=target_day;
       SELECT count(*) INTO available FROM generate_series(policy.first_hour,policy.last_hour) h
         WHERE (target_day+make_interval(hours=>h)) AT TIME ZONE 'America/Sao_Paulo'>=at_time
           AND NOT ((target_day+make_interval(hours=>h)) AT TIME ZONE 'America/Sao_Paulo'=ANY(occupied));
       IF remaining>available THEN
         slot:=blog_worker.catch_up_publication_slot(at_time,target_day,policy.first_hour,occupied);
         cadence:='catch_up_15m';
       END IF;
     END IF;
     IF slot IS NOT NULL THEN EXIT; END IF;
   END LOOP;
   IF slot IS NULL THEN CONTINUE; END IF;
   p.author_name:='Redação Apogee · produção assistida por IA';
   INSERT INTO blog_worker.publication_receipt(candidate_id,post_id,dossier_revision,dossier_hash,content_hash,comparison_attempt_id,text_attempt_id,image_attempt_id,topic,scheduled_at,publication_day,authorization_reference,cadence)
   VALUES(c.id,p.id,d.revision,d.document_hash,blog_worker.post_content_hash(p),comparison.id,t.id,i.id,selected_topic,slot,target_day,policy.authorization_reference||CASE cadence
     WHEN 'daily_batch' THEN '; '||policy.daily_batch_authorization_reference||CASE WHEN max_posts>10 THEN '; '||policy.recovery_reference ELSE '' END
     WHEN 'catch_up_15m' THEN '; '||policy.catch_up_authorization_reference ELSE '' END,cadence);
   UPDATE public.blog_post SET status='scheduled',scheduled_at=slot,seo_noindex=false,author_name=p.author_name,revision=revision+1,updated_at=now() WHERE id=p.id;
   UPDATE blog_worker.candidate SET reason='automatic_publication_scheduled' WHERE id=c.id;
   INSERT INTO public.blog_post_event(post_id,actor_name,action) VALUES(p.id,'Automação editorial Apogee','automatic_publication_scheduled');
   INSERT INTO blog_worker.operator_event(actor_id,action,target,detail) VALUES('authorized_hourly_publisher','automatic_publication_scheduled',c.id,jsonb_build_object('post_id',p.id,'scheduled_at',slot,'topic',selected_topic,'percentage',d.assessment->'percentage','human_review',false,'model_calls',0,'authorization',policy.authorization_reference,'cadence',cadence));
   RETURN jsonb_build_object('status','scheduled','post_id',p.id,'scheduled_at',slot,'topic',selected_topic,'cadence',cadence);
 END LOOP;
 RETURN '{"status":"idle","reason":"waiting_for_eligible_article"}'::jsonb;
END $$;

REVOKE ALL ON FUNCTION blog_worker.schedule_next_automatic_publication(date) FROM PUBLIC;

CREATE OR REPLACE FUNCTION blog_worker.schedule_automatic_publication() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE policy blog_worker.publication_policy; at_time timestamptz;
 local_day date; target_day date; slot timestamptz; existing integer; max_posts integer; ready integer; result jsonb;
BEGIN
 PERFORM singleton FROM blog_worker.control WHERE singleton AND NOT paused FOR UPDATE;
 IF NOT FOUND THEN RETURN '{"status":"blocked","reason":"paused"}'::jsonb; END IF;
 SELECT * INTO policy FROM blog_worker.publication_policy WHERE singleton;
 IF NOT policy.enabled THEN RETURN '{"status":"disabled"}'::jsonb; END IF;
 at_time:=clock_timestamp();
 local_day:=(at_time AT TIME ZONE 'America/Sao_Paulo')::date;
 IF local_day<policy.starts_on THEN RETURN '{"status":"waiting","reason":"publication_start_day"}'::jsonb; END IF;
 IF policy.daily_batch_starts_on IS NULL OR local_day<policy.daily_batch_starts_on THEN
   result:=blog_worker.schedule_next_automatic_publication(NULL);
   IF result->>'status'<>'idle' OR policy.daily_batch_starts_on IS NULL THEN RETURN result; END IF;
 END IF;
 FOR target_day IN SELECT local_day UNION ALL SELECT local_day+1 LOOP
   IF target_day<policy.daily_batch_starts_on THEN CONTINUE; END IF;
   slot:=(target_day+make_interval(hours=>policy.first_hour)) AT TIME ZONE 'America/Sao_Paulo';
   IF slot<=at_time OR EXISTS(SELECT 1 FROM blog_worker.publication_receipt r
     WHERE r.publication_day=target_day AND r.scheduled_at<>slot) THEN CONTINUE; END IF;
   SELECT count(*) INTO existing FROM blog_worker.publication_receipt r WHERE r.publication_day=target_day;
   max_posts:=blog_worker.recovery_capacity(target_day);
   IF existing>=max_posts THEN CONTINUE; END IF;
   IF max_posts>10 THEN
     -- Keep the same morning slot. Only a fully verified draft can add one receipt.
     -- The outer control lock serializes concurrent invocations and retries.
     result:=blog_worker.schedule_next_automatic_publication(target_day);
     IF result->>'status'='scheduled' THEN
       RETURN result||jsonb_build_object('scheduled_today',existing+1,'daily_limit',max_posts);
     END IF;
     RETURN jsonb_build_object('status','idle','reason','waiting_for_eligible_article',
       'scheduled_at',slot,'previously_scheduled',existing,'daily_limit',max_posts);
   END IF;
   SELECT count(*) INTO ready FROM blog_worker.candidate c JOIN public.blog_post p ON p.id=c.post_id
     WHERE c.status='draft' AND c.reason='human_review_required' AND p.status='draft'
       AND p.created_at>=policy.intake_not_before AND p.cover_media_id IS NOT NULL;
   IF ready<10-existing THEN
     RETURN jsonb_build_object('status','idle','reason','waiting_for_complete_morning_batch','scheduled_at',slot,
       'drafts_with_covers',ready,'previously_scheduled',existing);
   END IF;
   -- The inner block is a subtransaction. Every new receipt and CMS update is
   -- rolled back together if any of the ten could not pass the native checks.
   BEGIN
     FOR item IN 1..(10-existing) LOOP
       result:=blog_worker.schedule_next_automatic_publication(target_day);
       IF result->>'status' IS DISTINCT FROM 'scheduled' THEN RAISE SQLSTATE 'BW001'; END IF;
     END LOOP;
     IF slot<=clock_timestamp() THEN RAISE SQLSTATE 'BW001'; END IF;
   EXCEPTION WHEN SQLSTATE 'BW001' THEN
     RETURN jsonb_build_object('status','idle','reason','waiting_for_complete_morning_batch','scheduled_at',slot);
   END;
   RETURN jsonb_build_object('status','scheduled','scheduled_at',slot,'count',10,'cadence','daily_batch');
 END LOOP;
 RETURN '{"status":"idle","reason":"no_morning_batch_slot"}'::jsonb;
END $$;
