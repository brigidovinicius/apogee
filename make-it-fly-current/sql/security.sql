-- Run as the migration owner, never as the web login. No secrets in this migration.
begin;
set local lock_timeout = '4s';
set local statement_timeout = '30s';
-- Review checkout based on fe4e2ec5. Do not install against a newer catalogue.
do $$
begin
  if to_regclass('public.course_purchase') is not null then
    raise exception 'Review schema mismatch: use the security package covering all products';
  end if;
end $$;
create schema if not exists apogee_security;
revoke all on schema apogee_security from public;
set local search_path = apogee_security, pg_catalog;

create table if not exists outbox (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default clock_timestamp(),
  kind text not null check (kind in ('trap_hit','config_denied','admin_denied','admin_verified',
    'login_failed','login_ok','factor_failed','object_denied','scope_denied','upload_denied',
    'stripe_invalid','payment_mismatch','payment_error','export_started','export_ready','export_failed',
    'csp_violation','traffic_limited','session_revoked','admin_risk','role_input','checkout_invalid',
    'role_changed','management_changed','invitation_changed','factor_changed','access_changed',
    'payment_orphan','profile_read','account_blocked','security_test')),
  actor text check (actor ~ '^[0-9a-f]{32}$'),
  account text check (account ~ '^[0-9a-f]{32}$'),
  source text check (source ~ '^[0-9a-f]{32}$'),
  target text check (target ~ '^[0-9a-f]{32}$'),
  correlation uuid not null default gen_random_uuid(),
  delivered_at timestamptz
);
create index if not exists waiting on outbox(occurred_at) where delivered_at is null;
create index if not exists recent on outbox(kind,occurred_at);

-- Backpressure for the undelivered queue. Preserve space for privileged audit records.
create table if not exists queue_size (
  singleton boolean primary key default true check(singleton),
  pending bigint not null check(pending>=0),
  discarded bigint not null default 0, last_drop timestamptz
);
insert into queue_size(singleton,pending) select true,count(*) from outbox
  where delivered_at is null on conflict(singleton) do nothing;

create or replace function bound_queue() returns trigger language plpgsql security definer
set search_path=pg_catalog,apogee_security as $$
declare depth bigint;
begin
  if tg_op='UPDATE' then
    if old.delivered_at is null and new.delivered_at is not null then
      update queue_size set pending=pending-1 where singleton;
    elsif old.delivered_at is not null then
      raise exception 'Delivery already confirmed';
    end if;
    return new;
  end if;
  select pending into strict depth from queue_size where singleton for update;
  if depth>=95000 and new.kind not in ('admin_verified','role_changed','management_changed',
       'factor_changed','export_started','export_ready','export_failed','session_revoked',
       'invitation_changed','payment_mismatch','payment_orphan','trap_hit','account_blocked','security_test') then
    update queue_size set discarded=discarded+1,last_drop=now() where singleton;
    return null;
  end if;
  if depth>=100000 then
    if new.kind in ('payment_mismatch','payment_orphan','trap_hit') then
      update queue_size set discarded=discarded+1,last_drop=now() where singleton;
      return null;
    end if;
    raise exception 'Audit queue full';
  end if;
  update queue_size set pending=pending+1 where singleton;
  return new;
end $$;
drop trigger if exists security_capacity on outbox;
create trigger security_capacity before insert or update of delivered_at on outbox
  for each row execute function bound_queue();
create table if not exists mcp_pending (
  id uuid primary key default gen_random_uuid(),
  member_id text not null references public."user"(id) on delete cascade,
  token_id text not null, client_id text not null,
  operation text not null check(operation in ('create_collection','update_collection','set_collection_opportunity','set_calendar_opportunity')),
  parameters jsonb not null check(jsonb_typeof(parameters)='object' and octet_length(parameters::text)<=8192),
  expires_at timestamptz not null default now()+interval '5 minutes'
);
create index if not exists pending_member on mcp_pending(member_id,expires_at);

create table if not exists admin_key (
  credential_id text primary key,
  member_id text not null references public."user"(id) on delete cascade,
  public_key bytea not null,
  counter bigint not null default 0 check(counter>=0),
  added_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists admin_key_member on admin_key(member_id) where revoked_at is null;
-- One-use approval created by an operator independently of the browser.
create table if not exists enrollment (
  digest text primary key check(digest ~ '^[a-f0-9]{64}$'),
  member_id text not null references public."user"(id) on delete cascade,
  expires_at timestamptz not null, created_at timestamptz not null default now(),
  check(expires_at<=created_at+interval '15 minutes')
);
create table if not exists challenge (
  session_id text primary key references public.session(id) on delete cascade,
  member_id text not null references public."user"(id) on delete cascade,
  purpose text not null check(purpose in ('register','authenticate')),
  nonce text not null, expires_at timestamptz not null
);
create table if not exists verified (
  session_id text primary key references public.session(id) on delete cascade,
  member_id text not null references public."user"(id) on delete cascade,
  credential_id text not null references admin_key(credential_id) on delete cascade,
  verified_at timestamptz not null default now(), last_seen timestamptz not null default now()
);
create index if not exists verified_member on verified(member_id);

create or replace function capture_change() returns trigger language plpgsql security definer
set search_path=pg_catalog,apogee_security as $$
begin
  if tg_table_name='user' then
    if tg_op='INSERT' then
      if new.role='admin' or new.can_manage_admins then
        raise exception 'Privileged self-registration denied';
      end if;
      return new;
    end if;
    if new.role is distinct from old.role then
      insert into outbox(kind) values ('role_changed');
    end if;
    if new.can_manage_admins is distinct from old.can_manage_admins then
      insert into outbox(kind) values ('management_changed');
    end if;
    if new.blocked and not old.blocked then insert into outbox(kind) values ('account_blocked'); end if;
    if (new.role,new.can_manage_admins,new.blocked,new.email_verified,new.email)
      is distinct from (old.role,old.can_manage_admins,old.blocked,old.email_verified,old.email) then
      delete from verified where member_id=new.id;
      delete from challenge where member_id=new.id;
      delete from enrollment where member_id=new.id;
      if new.role<>'admin' or new.blocked or new.email<>old.email or not new.email_verified then
        update admin_key set revoked_at=now() where member_id=new.id and revoked_at is null;
      end if;
    end if;
  elsif tg_table_name='admin_key' then
    insert into outbox(kind) values ('factor_changed');
    delete from verified where member_id=coalesce(new.member_id,old.member_id);
  else
    insert into outbox(kind) values (tg_argv[0]);
  end if;
  return null;
end $$;

drop trigger if exists security_admin on public."user";
create trigger security_admin after insert or update of role,can_manage_admins,blocked,email_verified,email
  on public."user" for each row execute function capture_change();
drop trigger if exists security_factor on admin_key;
create trigger security_factor after insert or update of revoked_at or delete on admin_key
  for each row execute function capture_change();
drop trigger if exists security_invite on public.member_invitation_event;
create trigger security_invite after insert on public.member_invitation_event
  for each row execute function capture_change('invitation_changed');
drop trigger if exists security_profile on public.member_profile_access;
create trigger security_profile after insert on public.member_profile_access
  for each row execute function capture_change('profile_read');
do $$
declare rel text;
begin
  foreach rel in array array['community_invoice','radar_purchase'] loop
    if to_regclass('public.'||rel) is not null then
      execute format('drop trigger if exists security_billing on public.%I',rel);
      execute format('create trigger security_billing after insert or update of status on public.%I for each row execute function capture_change(''access_changed'')',rel);
    end if;
  end loop;
end $$;
revoke all on all tables in schema apogee_security from public;
revoke all on all functions in schema apogee_security from public;
commit;
