-- Provision a NEW dedicated login separately. The migration owner keeps its existing rights.
-- Apply in a restored environment first. No default grants to new or unknown tables.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
-- Review checkout based on fe4e2ec5. Do not install against a newer catalogue.
do $$
begin
  if to_regclass('public.course_purchase') is not null then
    raise exception 'Review schema mismatch: use the security package covering all products';
  end if;
end $$;
do $$
begin
  if not exists(select 1 from pg_roles where rolname='apogee_web_runtime'
      and not rolsuper and not rolcreaterole and not rolcreatedb and not rolbypassrls)
     or pg_has_role('apogee_web_runtime','apogee_app','MEMBER')
     or has_schema_privilege('apogee_web_runtime','public','CREATE')
     or has_database_privilege('apogee_web_runtime',current_database(),'CREATE')
     or exists(select 1 from pg_tables where tableowner='apogee_web_runtime') then
    raise exception 'Web runtime requires a separate unprivileged role';
  end if;
end $$;
grant usage on schema public to apogee_web_runtime;
grant select,insert on public."user" to apogee_web_runtime;
grant update(name,email,email_verified,image,username,bio,adult_declared,name_needs_confirmation,updated_at,role)
  on public."user" to apogee_web_runtime;

-- Writes of protected flags are not granted. Only a currently valid invitation may change the role.
create or replace function apogee_security.check_runtime_role() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if old.role=new.role or not pg_has_role(current_user,'apogee_web_runtime','MEMBER')
     or exists(select 1 from pg_roles where rolname=current_user and rolsuper) then
    return new;
  end if;
  if new.role<>'admin' or old.role<>'member' or old.blocked or not old.email_verified or
    new.email is distinct from old.email or not exists (
      select 1 from public.member_invitation i
        join public."user" issuer on issuer.id=i.issuer_id
        where i.status='pending' and i.role='admin' and i.expires_at>now()
        and lower(i.email)=lower(old.email) and issuer.id<>old.id
        and issuer.role='admin' and issuer.can_manage_admins and issuer.email_verified and not issuer.blocked
    ) then raise exception 'Privileged role change denied'; end if;
  return new;
end $$;
drop trigger if exists security_runtime_role on public."user";
create trigger security_runtime_role before update of role on public."user"
  for each row execute function apogee_security.check_runtime_role();
revoke all on function apogee_security.check_runtime_role() from public;

-- Named catalogue and feature tables. Absent optional features get no grants.
do $$
declare r record; sequence_name text;
begin
  for r in select * from (values
    ('select',array['radar_legacy_access','member_tool','member_tool_category','member_benefit_category',
      'member_benefit_organization','member_benefit_monitor','member_learning_track','member_learning_module']),
    ('select,insert',array['member_invitation_event','member_profile_access','member_deliverable_audit',
      'member_protection_audit','community_stripe_event','radar_stripe_event','blog_post_event',
      'editorial_role_event','editorial_draft_revision','editorial_publication','member_monthly_detail_unlock']),
    ('select,insert,update',array['member_invitation','community_customer','community_checkout_attempt',
      'community_guest_checkout','community_invoice','community_subscription',
      'community_contact','radar_purchase','store_drop_signup','apogee_behavior_daily','member_benefit_redemption',
      'member_learning_progress','member_participation','member_learning_activity','member_adult_review',
      'radar_free_event','radar_free_opportunity','mcp_oauth_family','workshop_voucher_assignment',
      'workshop_voucher_batch','workshop_voucher_stock','radar_calendar_digest_budget','radar_preference_mail_budget',
      'radar_google_calendar_metric','radar_google_calendar_queue_state']),
    ('select,insert,update,delete',array['session','account','verification','rate_limit','member_dependent',
      'member_avatar','member_favorite','forum_category','forum_topic','forum_post','gallery_photo','blog_post','blog_media',
      'member_benefit','member_benefit_saved','apogee_survey','apogee_survey_progress','apogee_survey_response',
      'mcp_oauth_client','mcp_oauth_client_assertion','mcp_oauth_client_resource','mcp_oauth_consent',
      'mcp_oauth_access_token','mcp_oauth_refresh_token','mcp_oauth_resource','radar_calendar_collection',
      'radar_calendar_collection_item','radar_calendar_digest_job','radar_calendar_digest_state','radar_calendar_feed',
      'radar_calendar_filter','radar_calendar_follow','radar_google_calendar','radar_google_calendar_event',
      'radar_google_calendar_oauth','radar_preference','radar_preference_delivery','radar_saved_opportunity',
      'radar_recommendation_dismissal','radar_amplitude_consent','editorial_role_grant','editorial_draft','editorial_suggestion'])
    ) as permissions(privileges,tables)
  loop
    for sequence_name in select unnest(r.tables) loop
      if to_regclass(format('public.%I',sequence_name)) is not null then
        execute format('grant %s on table public.%I to apogee_web_runtime',r.privileges,sequence_name);
        if r.privileges like '%insert%' and exists(select 1 from information_schema.columns
            where table_schema='public' and table_name=sequence_name and column_name='id') then
          if pg_get_serial_sequence(format('public.%I',sequence_name),'id') is not null then
            execute format('grant usage on sequence %s to apogee_web_runtime',pg_get_serial_sequence(format('public.%I',sequence_name),'id'));
          end if;
        end if;
      end if;
    end loop;
  end loop;
end $$;
commit;
