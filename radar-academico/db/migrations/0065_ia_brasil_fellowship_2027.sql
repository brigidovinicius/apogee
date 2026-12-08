set local lock_timeout = '5s';

-- The edition has a verified application form and no announced deadline.
-- Keep the exception out of the rules for other scholarships and editions.
create function public.radar_ia_brasil_fellowship_open(item public.opportunities)
returns boolean
language sql stable
set search_path = pg_catalog, public, pg_temp
as $$
  select item.official_source_id = 'ia-brasil-fellowship-2027'
    and item.title = 'IA Brasil Fellowship 2027'
    and item.benefit_type = 'academic_scholarship'
    and item.categories = array['bolsas']
    and item.application_route = 'direct_application'
    and item.extraction_method = 'manual_assisted'
    and item.opportunity_status = 'open'
    and item.deadline_precision = 'not_informed' and item.deadline_at is null
    and item.review_status = 'approved' and item.verified_at is not null
    and item.verification_method = 'admin' and item.published_at <= now()
    and item.deleted_at is null and item.publication_issue is null and not item.source_conflict
    and item.evidence_json->'registration_availability'->>'source_url' = 'https://iabrasil.com/bolsa#inscricao'
    and nullif(btrim(item.evidence_json->'registration_availability'->>'excerpt'), '') is not null
    and item.evidence_json->'opportunity_status'->>'source_url' = 'https://iabrasil.com/bolsa#inscricao'
    and nullif(btrim(item.evidence_json->'opportunity_status'->>'excerpt'), '') is not null
$$;

revoke all on function public.radar_ia_brasil_fellowship_open(public.opportunities) from public;
grant execute on function public.radar_ia_brasil_fellowship_open(public.opportunities) to radar_reader, radar_editor;

create policy ia_brasil_fellowship_public on opportunities for select to radar_reader using (
  public.radar_ia_brasil_fellowship_open(opportunities)
  and exists (
    select 1 from official_sources s where s.id = opportunities.official_source_id
      and s.active and s.verification_status = 'verified' and s.extraction_mode = 'reference_only'
  )
);

create policy ia_brasil_fellowship_source_public on opportunity_sources for select to radar_reader using (
  active and is_primary and source_page_url = 'https://iabrasil.com/bolsa#inscricao'
  and exists (
    select 1 from opportunities o where o.id = opportunity_id and public.radar_ia_brasil_fellowship_open(o)
  )
);

insert into official_sources (
  id, name, institution_name, institution_acronym, source_type, base_url,
  allowed_domains, allowed_path_prefixes, listing_urls, extraction_mode,
  audience_scope, geographic_scope, categories, priority, active, verification_status,
  verification_method, verification_evidence_url, verified_at, verified_by, audit_evidence_url, notes
) values (
  'ia-brasil-fellowship-2027', 'IA Brasil Fellowship 2027', 'Fundação IA Brasil', 'IA Brasil',
  'official_reference', 'https://iabrasil.com/bolsa',
  array['iabrasil.com'], array['/bolsa', '/regulamento.html'], array[]::text[], 'reference_only',
  array['mixed'], array['Brasil'], array['bolsas'], 50, true, 'verified',
  'operator_authorized_agent', 'https://iabrasil.com/regulamento.html', '2026-12-08T21:43:00Z',
  'codex:operator-authorized-agent', 'https://iabrasil.com/regulamento.html',
  'Edição 2027. Formulário público conferido no navegador em 08/12/2026. Revalidar o formulário e o prazo no regulamento por revisão editorial.'
) on conflict (id) do nothing;
