CREATE TABLE IF NOT EXISTS public.editorial_role_grant (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  role text NOT NULL,
  granted_by text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.editorial_role_event (
  id uuid PRIMARY KEY,
  user_id text NOT NULL,
  role text NOT NULL,
  action text NOT NULL CHECK (action IN ('grant', 'revoke')),
  actor_id text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.editorial_draft (
  id uuid PRIMARY KEY,
  area text NOT NULL CHECK (area IN ('radar', 'blog')),
  kind text NOT NULL CHECK (
    (area = 'radar' AND kind = 'opportunity') OR
    (area = 'blog' AND kind IN ('article', 'pitch'))
  ),
  base_id text,
  base_revision integer,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 500),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((base_id IS NULL AND base_revision IS NULL) OR
    (kind <> 'pitch' AND base_id IS NOT NULL AND base_revision IS NOT NULL AND base_revision > 0))
);

CREATE INDEX IF NOT EXISTS editorial_draft_area_recent
  ON public.editorial_draft (area, updated_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.editorial_draft_revision (
  draft_id uuid NOT NULL REFERENCES public.editorial_draft(id),
  revision integer NOT NULL CHECK (revision > 0),
  actor_id text NOT NULL,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (draft_id, revision)
);

ALTER TABLE public.editorial_role_grant DROP CONSTRAINT IF EXISTS editorial_role_grant_role_check;
ALTER TABLE public.editorial_role_grant ADD CONSTRAINT editorial_role_grant_role_check
  CHECK (role IN ('radar_editor', 'blog_editor', 'radar_publisher', 'blog_publisher'));
ALTER TABLE public.editorial_role_event DROP CONSTRAINT IF EXISTS editorial_role_event_role_check;
ALTER TABLE public.editorial_role_event ADD CONSTRAINT editorial_role_event_role_check
  CHECK (role IN ('radar_editor', 'blog_editor', 'radar_publisher', 'blog_publisher'));

CREATE TABLE IF NOT EXISTS public.editorial_publication (
  draft_id uuid NOT NULL,
  revision integer NOT NULL,
  request_id uuid NOT NULL UNIQUE,
  status text NOT NULL CHECK (status IN ('pending', 'applied', 'rejected')),
  target_id text,
  submitted_by text NOT NULL,
  applied_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (draft_id, revision),
  FOREIGN KEY (draft_id, revision) REFERENCES public.editorial_draft_revision(draft_id, revision),
  CHECK ((status = 'applied' AND target_id IS NOT NULL AND applied_by IS NOT NULL) OR
    (status <> 'applied' AND target_id IS NULL AND applied_by IS NULL))
);

CREATE TABLE IF NOT EXISTS public.editorial_suggestion (
  id uuid PRIMARY KEY,
  area text NOT NULL CHECK (area IN ('blog', 'radar')),
  author_id text NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 5 AND 180),
  rationale text NOT NULL CHECK (char_length(rationale) BETWEEN 10 AND 4000),
  source_url text,
  source_date date,
  blog_topic text,
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'pending', 'queued')),
  issue text,
  request_id uuid UNIQUE,
  candidate_id text,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (state = 'draft' AND request_id IS NULL AND candidate_id IS NULL) OR
    (area = 'radar' AND state IN ('pending', 'queued') AND request_id IS NOT NULL AND candidate_id IS NULL) OR
    (area = 'blog' AND state = 'queued' AND candidate_id IS NOT NULL AND request_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS editorial_suggestion_area_recent
  ON public.editorial_suggestion (area, updated_at DESC, id DESC);
