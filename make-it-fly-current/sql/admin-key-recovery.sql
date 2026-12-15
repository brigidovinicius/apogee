-- Install once in the existing administrative key database. No grant of a login or admin role.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
select pg_advisory_xact_lock(8215215,1513);
set local search_path=pg_catalog,apogee_security;
set local role apogee_key_owner;

alter table apogee_security.challenge add column recovery_step text
  check (recovery_step in ('issue','replace','prove'));
create table apogee_security.key_recovery (
  member_id text primary key references public."user"(id) on delete cascade,
  active text[] not null default '{}',
  staged text[], stage_session text, stage_until timestamptz,
  recovery_session text, recovery_nonce text, recovery_until timestamptz,
  candidate_id text, candidate_key bytea, candidate_counter bigint,
  confirmed_at timestamptz, replaced_at timestamptz,
  check (cardinality(active) <= 4 and (staged is null or cardinality(staged)=5))
);
create table apogee_security.recovery_event (
  id uuid primary key default gen_random_uuid(),
  member_id text not null references public."user"(id) on delete cascade,
  kind text not null check(kind in ('confirmed','used','replaced')),
  occurred_at timestamptz not null default clock_timestamp()
);
create view apogee_security.recovery_status as
  select member_id,cardinality(active) as remaining,confirmed_at,replaced_at
  from apogee_security.key_recovery;

-- Staging cannot erase an existing set. Only a separate confirmation rotates it.
create function apogee_security.stage_codes(m text,s text,credential text,hashes text[])
returns void language plpgsql security definer set search_path=pg_catalog,apogee_security as $$
begin
 if hashes is null or cardinality(hashes)<>5 or
    (select count(distinct h) from unnest(hashes) as h where h ~ '^[a-f0-9]{64}$')<>5
    or not exists(select from admin_key where member_id=m and credential_id=credential
      and revoked_at is null and tested_at>=now()-interval '1 minute') then
   raise exception 'Unavailable'; end if;
 update key_recovery set staged=hashes,stage_session=s,stage_until=now()+interval '10 minutes' where member_id=m;
 if not found then raise exception 'Unavailable'; end if;
end $$;

create function apogee_security.confirm_codes(m text,s text,h text)
returns uuid language plpgsql security definer set search_path=pg_catalog,apogee_security as $$
declare event_id uuid;
begin
 update key_recovery set active=staged[2:5],confirmed_at=clock_timestamp(),
   staged=null,stage_session=null,stage_until=null,recovery_session=null,recovery_until=null,
   recovery_nonce=null,candidate_id=null,candidate_key=null,candidate_counter=null
   where member_id=m and stage_session=s and stage_until>now() and staged[1]=h;
 if not found then raise exception 'Unavailable'; end if;
 insert into recovery_event(member_id,kind) values(m,'confirmed') returning id into event_id;
 return event_id;
end $$;

-- Consume once before WebAuthn begins. A cancellation cannot invalidate the existing keys.
create function apogee_security.use_code(m text,s text,h text,n text)
returns void language plpgsql security definer set search_path=pg_catalog,apogee_security as $$
begin
 update key_recovery set active=array_remove(active,h),recovery_nonce=n,recovery_session=s,
   recovery_until=now()+interval '10 minutes',candidate_id=null,candidate_key=null,candidate_counter=null,
   staged=null,stage_session=null,stage_until=null
   where member_id=m and h=any(active);
 if not found then raise exception 'Unavailable'; end if;
 insert into recovery_event(member_id,kind) values(m,'used');
end $$;

create function apogee_security.save_candidate(m text,s text,n text,k text,pk bytea,c bigint)
returns void language plpgsql security definer set search_path=pg_catalog,apogee_security as $$
begin
 if exists(select from admin_key where credential_id=k or public_key=pk) or c<0 or k is null or pk is null then
   raise exception 'Unavailable'; end if;
 update key_recovery set candidate_id=k,candidate_key=pk,candidate_counter=c,recovery_nonce=null
   where member_id=m and recovery_session=s and recovery_nonce=n and recovery_until>now();
 if not found then raise exception 'Unavailable'; end if;
end $$;
create function apogee_security.candidate(m text,s text)
returns table(credential_id text,public_key bytea,counter bigint)
language sql stable security definer set search_path=pg_catalog,apogee_security as $$
  select candidate_id,candidate_key,candidate_counter from key_recovery
   where member_id=m and recovery_session=s and recovery_until>now() and candidate_id is not null
$$;

-- No UPDATE privilege on revoked_at is granted to the web. Promotion is atomic.
create function apogee_security.promote_candidate(m text,s text,k text,c bigint)
returns uuid language plpgsql security definer set search_path=pg_catalog,apogee_security as $$
declare r key_recovery%rowtype; event_id uuid;
begin
 select * into strict r from key_recovery where member_id=m and recovery_session=s and
    candidate_id=k and recovery_until>now() for update;
 if c<r.candidate_counter then raise exception 'Unavailable'; end if;
 insert into admin_key(credential_id,member_id,public_key,counter,tested_at)
   values(k,m,r.candidate_key,c,now());
 update admin_key set revoked_at=now() where member_id=m and revoked_at is null and credential_id<>k;
 delete from enrollment where member_id=m;
 delete from challenge where member_id=m;
 update key_recovery set staged=null,stage_session=null,stage_until=null,recovery_session=null,
   recovery_nonce=null,recovery_until=null,candidate_id=null,candidate_key=null,candidate_counter=null,
   replaced_at=clock_timestamp() where member_id=m;
 insert into recovery_event(member_id,kind) values(m,'replaced') returning id into event_id;
 return event_id;
end $$;

create function apogee_security.clear_recovery_on_change() returns trigger language plpgsql
security definer set search_path=pg_catalog,apogee_security as $$
begin
 delete from key_recovery where member_id=new.id;
 return null;
end $$;
revoke all on apogee_security.key_recovery,apogee_security.recovery_event,apogee_security.recovery_status from public,apogee_app;
revoke all on function apogee_security.clear_recovery_on_change() from public;
grant select on apogee_security.recovery_status to apogee_app;
do $$
declare sig text;
begin
 foreach sig in array array['stage_codes(text,text,text,text[])','confirm_codes(text,text,text)',
  'use_code(text,text,text,text)','save_candidate(text,text,text,text,bytea,bigint)',
  'candidate(text,text)','promote_candidate(text,text,text,bigint)'] loop
   execute format('revoke all on function apogee_security.%s from public',sig);
   execute format('grant execute on function apogee_security.%s to apogee_app',sig);
 end loop;
end $$;
reset role;
create trigger security_recovery_change after update of role,blocked,email_verified,email on public."user"
  for each row when (old.role='admin' and (new.role is distinct from 'admin' or new.blocked
    or not new.email_verified or new.email is distinct from old.email))
  execute function apogee_security.clear_recovery_on_change();

insert into apogee_security.key_recovery(member_id)
 select id from public."user" where role='admin' and email_verified and not blocked;
do $$ begin
 if (select count(*) from apogee_security.key_recovery)<>2
    or has_table_privilege('apogee_app','apogee_security.key_recovery','SELECT,UPDATE')
    or has_column_privilege('apogee_app','apogee_security.admin_key','revoked_at','UPDATE')
    or has_table_privilege('apogee_app','apogee_security.enrollment','INSERT')
 then raise exception 'Check eligible accounts and roles'; end if;
end $$;
commit;
