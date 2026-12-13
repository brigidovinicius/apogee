-- Apply once, as the members application role, in a single transaction.
CREATE TABLE member_favorite (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  opportunity_id text NOT NULL CHECK (opportunity_id ~ '^[A-Za-z0-9_-]{1,200}$'),
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, opportunity_id)
);
CREATE TABLE member_participation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  edition text NOT NULL,
  title text NOT NULL,
  event_date date,
  declared_at timestamptz NOT NULL DEFAULT now(),
  confirmed_by text REFERENCES "user"(id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  UNIQUE (user_id, item_id, edition)
);
CREATE TABLE member_profile_access (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text REFERENCES "user"(id) ON DELETE SET NULL,
  member_id text REFERENCES "user"(id) ON DELETE SET NULL,
  area text NOT NULL CHECK (area IN ('profile','radar','attendance','album','image','confirm','unconfirm')),
  accessed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX member_profile_access_member ON member_profile_access(member_id,accessed_at);
