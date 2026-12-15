-- One-time bootstrap only. Run as the maintenance account after testing a restore.
-- The existing web role cannot mint approvals, change grants or un-revoke a key.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '20s';
select pg_advisory_xact_lock(8215215, 1512);
create role apogee_key_owner nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
create schema apogee_security authorization apogee_key_owner;
revoke all on schema apogee_security from public;
grant usage on schema public to apogee_key_owner;
grant references(id) on public."user", public.session to apogee_key_owner;
set local role apogee_key_owner;
set local search_path=pg_catalog,apogee_security;
create table apogee_security.admin_key (
  credential_id text primary key,
  member_id text not null references public."user"(id) on delete cascade,
  public_key bytea not null,
  counter bigint not null default 0 check(counter>=0),
  added_at timestamptz not null default now(),
  revoked_at timestamptz,
  tested_at timestamptz
);
create index admin_key_member on apogee_security.admin_key(member_id) where revoked_at is null;
create table apogee_security.enrollment (
  digest text primary key check(digest ~ '^[a-f0-9]{64}$'),
  member_id text not null unique references public."user"(id) on delete cascade,
  expires_at timestamptz not null, created_at timestamptz not null default now(),
  check(expires_at<=created_at+interval '10 minutes')
);
create table apogee_security.challenge (
  session_id text primary key references public.session(id) on delete cascade,
  member_id text not null references public."user"(id) on delete cascade,
  purpose text not null check(purpose in ('register','authenticate')),
  nonce text not null, expires_at timestamptz not null, chosen text
);
create index challenge_by_member on apogee_security.challenge(member_id);
create table apogee_security.key_audit (
  id uuid primary key, occurred_at timestamptz not null,
  kind text not null check(kind in ('registered','tested')),
  signature text not null check(signature ~ '^[a-f0-9]{64}$')
);
create function apogee_security.invalidate_admin_keys() returns trigger language plpgsql
  security definer set search_path=pg_catalog,apogee_security as $$
begin
  delete from apogee_security.challenge where member_id=new.id;
  delete from apogee_security.enrollment where member_id=new.id;
  if new.role is distinct from 'admin' or new.blocked or not new.email_verified or new.email is distinct from old.email then
    update apogee_security.admin_key set revoked_at=now() where member_id=new.id and revoked_at is null;
  end if;
  return null;
end $$;
revoke all on all tables in schema apogee_security from public;
revoke all on all functions in schema apogee_security from public;
grant usage on schema apogee_security to apogee_app;
grant select, insert(member_id,credential_id,public_key,counter), update(counter,tested_at)
  on apogee_security.admin_key to apogee_app;
grant select,delete on apogee_security.enrollment to apogee_app;
grant select,insert,update,delete on apogee_security.challenge to apogee_app;
grant insert on apogee_security.key_audit to apogee_app;
reset role;
create trigger security_admin after update of role,can_manage_admins,blocked,email_verified,email on public."user"
  for each row when ((old.role='admin' or new.role='admin') and
    (old.role,old.can_manage_admins,old.blocked,old.email_verified,old.email)
    is distinct from (new.role,new.can_manage_admins,new.blocked,new.email_verified,new.email))
  execute function apogee_security.invalidate_admin_keys();
do $$
begin
  if has_table_privilege('apogee_app','apogee_security.enrollment','INSERT')
    or has_table_privilege('apogee_app','apogee_security.key_audit','DELETE')
    or has_column_privilege('apogee_app','apogee_security.admin_key','revoked_at','UPDATE')
    or pg_has_role('apogee_app','apogee_key_owner','MEMBER') then
    raise exception 'unexpected role grants';
  end if;
end $$;
commit;
