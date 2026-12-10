CREATE TABLE IF NOT EXISTS public.editorial_role_grant (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('radar_editor', 'blog_editor')),
  granted_by text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.editorial_role_event (
  id uuid PRIMARY KEY,
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('radar_editor', 'blog_editor')),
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
