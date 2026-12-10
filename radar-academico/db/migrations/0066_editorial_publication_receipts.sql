set local lock_timeout = '5s';

create table public.radar_editorial_publication_receipt (
  request_id uuid primary key,
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  opportunity_id uuid references public.opportunities (id),
  response_code smallint not null check (response_code in (200, 400, 404, 409)),
  created_at timestamptz not null default now(),
  check ((response_code = 200 and opportunity_id is not null) or (response_code <> 200 and opportunity_id is null))
);

alter table public.radar_editorial_publication_receipt enable row level security;
alter table public.radar_editorial_publication_receipt force row level security;
revoke all on public.radar_editorial_publication_receipt from public, radar_reader, radar_ai_worker;
grant select, insert on public.radar_editorial_publication_receipt to radar_editor;
create policy radar_editorial_receipt_admin on public.radar_editorial_publication_receipt for all to radar_editor
  using (current_setting('app.is_admin', true) = 'true')
  with check (current_setting('app.is_admin', true) = 'true');
