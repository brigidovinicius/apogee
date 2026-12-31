-- Standalone additive migration. Only newly consented Grok checkouts.
create table if not exists public.grok_ad_order (
  reference text primary key check (reference ~ '^grk_[a-f0-9]{32}$'),
  created_at timestamptz not null default now(),
  livemode boolean not null,
  source text not null check (source in ('fb','ig','msg','an','facebook','instagram','meta','threads','th')),
  campaign text check (campaign ~ '^[1-9][0-9]{4,23}$'),
  adset text check (adset ~ '^[1-9][0-9]{4,23}$'),
  ad text not null check (ad ~ '^[1-9][0-9]{4,23}$'),
  device text not null check (device in ('mobile','desktop')),
  consent_version text not null default 'grok-v1',
  session_id text unique references public.course_purchase(session_id) on delete cascade,
  stripe_at timestamptz,
  meta_payload text,
  meta_at timestamptz,
  attempts integer not null default 0,
  lease_until timestamptz,
  last_error text check(last_error in ('meta','stripe','both'))
);
create index if not exists grok_ad_order_created on public.grok_ad_order (created_at);
