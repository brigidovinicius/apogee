-- Apply once as the members role, in a single transaction, after 0031.
-- As with 0032 this is a targeted SQL migration (see the release checklist).
SET LOCAL lock_timeout = '4s';

ALTER TABLE radar_preference
  ADD COLUMN app_sources text[] NOT NULL DEFAULT ARRAY['radar','tool','benefit','deadline']::text[]
    CHECK (app_sources <@ ARRAY['radar','tool','benefit','deadline']::text[]),
  ADD COLUMN email_sources text[] NOT NULL DEFAULT ARRAY['radar']::text[]
    CHECK (email_sources <@ ARRAY['radar','tool','benefit']::text[]),
  ADD COLUMN inbox_checked_at timestamptz,
  ADD COLUMN unsubscribe_token text NOT NULL UNIQUE
    DEFAULT (replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''))
    CHECK (unsubscribe_token ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT radar_email_scope CHECK (
    (email_option = 'off' OR cardinality(email_sources) > 0)
    AND (email_option <> 'urgent' OR 'radar' = ANY(email_sources))
  );

-- Existing opt-ins cover Radar alone. Never retry a legacy payload without
-- the new opt-out link. Retain delivery keys for duplicate prevention.
UPDATE radar_preference_delivery SET subject='', body='' WHERE sent_at IS NULL AND body <> '';

-- Keep references, not snapshots of subscriber-only text, offers or links.
CREATE TABLE member_notification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES radar_preference(user_id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('radar','tool','benefit')),
  item_id text NOT NULL CHECK (length(item_id) BETWEEN 1 AND 255),
  urgent boolean NOT NULL DEFAULT false CHECK (NOT urgent OR source='radar'),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  dismissed_at timestamptz,
  visible boolean NOT NULL DEFAULT true,
  UNIQUE(user_id, source, item_id, urgent)
);
CREATE INDEX member_notification_timeline ON member_notification(user_id, created_at DESC);
