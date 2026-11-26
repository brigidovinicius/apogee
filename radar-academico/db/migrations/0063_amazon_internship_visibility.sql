CREATE POLICY opportunities_amazon_internship_public ON public.opportunities
AS PERMISSIVE FOR SELECT TO radar_reader USING (
  official_source_id = 'amazon-brasil-estagios'
  AND benefit_type = 'internship'
  AND country_code = 'BR'
  AND review_status = 'approved'
  AND opportunity_status = 'open'
  AND verified_at IS NOT NULL AND verification_method = 'automatic'
  AND NOT source_conflict AND deleted_at IS NULL
  AND publication_issue IS NULL AND published_at IS NOT NULL
  AND deadline_precision = 'not_informed' AND deadline_at IS NULL
  AND coalesce(last_source_check_at, verified_at) > now() - interval '48 hours'
  AND coalesce(evidence_json->'registration_availability'->>'excerpt','') <> ''
  AND coalesce(evidence_json->'location'->>'excerpt','') <> ''
  AND EXISTS (
    SELECT 1 FROM public.official_sources s WHERE s.id = opportunities.official_source_id
      AND s.active AND s.verification_status = 'verified'
  )
);

-- The referenced row remains subject to the reader policies on opportunities.
CREATE POLICY opportunity_sources_amazon_internship_public ON public.opportunity_sources
AS PERMISSIVE FOR SELECT TO radar_reader USING (
  active AND official_source_id = 'amazon-brasil-estagios'
  AND EXISTS (
    SELECT 1 FROM public.opportunities o
    WHERE o.id = opportunity_sources.opportunity_id
      AND o.official_source_id = 'amazon-brasil-estagios'
      AND o.benefit_type = 'internship'
  )
);
