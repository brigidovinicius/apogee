-- Targeted migration. Run as the members role in one transaction.
SET LOCAL lock_timeout = '4s';

CREATE TABLE public.member_team_progress (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  module smallint NOT NULL CHECK (module BETWEEN 1 AND 3),
  position smallint NOT NULL CHECK (position BETWEEN 0 AND 950),
  reached smallint NOT NULL CHECK (reached BETWEEN 0 AND 95),
  completed boolean NOT NULL DEFAULT false,
  exercises jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(exercises) = 'object'),
  touched_at bigint NOT NULL,
  PRIMARY KEY (user_id, module)
);
