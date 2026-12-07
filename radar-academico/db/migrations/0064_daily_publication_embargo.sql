-- Keep queued publications hidden even when a permissive calendar policy also matches.
CREATE POLICY opportunities_publication_embargo ON public.opportunities
AS RESTRICTIVE FOR SELECT TO radar_reader
USING (published_at IS NULL OR published_at <= now());
