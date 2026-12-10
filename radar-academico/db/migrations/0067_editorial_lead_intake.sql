set local lock_timeout = '5s';

create table public.radar_editorial_lead_intake (
  request_id uuid primary key,
  url text not null,
  title text not null,
  lead_id uuid references public.discovery_leads(id) on delete set null,
  decision text not null check (decision in ('queued', 'needs_source')),
  created_at timestamptz not null default now()
);

alter table public.radar_editorial_lead_intake enable row level security;
alter table public.radar_editorial_lead_intake force row level security;
revoke all on public.radar_editorial_lead_intake from public, radar_reader, radar_ai_worker;
grant select, insert on public.radar_editorial_lead_intake to radar_editor;
create policy radar_editorial_lead_intake_admin on public.radar_editorial_lead_intake for all to radar_editor
  using (current_setting('app.is_admin', true) = 'true')
  with check (current_setting('app.is_admin', true) = 'true');
