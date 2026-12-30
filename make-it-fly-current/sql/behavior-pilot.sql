-- Explicit migration for the v2 pilot. Never run this file during application startup.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE public.apogee_behavior_pilot_daily (
  day date NOT NULL,
  page text NOT NULL CHECK (page IN ('P001','P010','P024','P026','P027','P042','P048','P036','P043','P045')),
  event text NOT NULL CHECK (event IN ('view','reading','scrollable','depth','focus','section','pause','last','quiet',
    'present','exposure','click','assisted','goal_seen','goal','any_click','navigation','arrival','signal','attempt')),
  target text NOT NULL CHECK (target ~ '^[a-zA-Z0-9_.]{1,48}$'),
  device text NOT NULL CHECK (device IN ('mobile','desktop')),
  count bigint NOT NULL CHECK (count > 0),
  PRIMARY KEY (day,page,event,target,device),
  CHECK (page NOT IN ('P036','P043','P045') OR event IN ('view','signal','goal_seen','goal')),
  CHECK (page <> 'P045' OR event = 'view'),
  CHECK (target <> 'confirmed' OR (page IN ('P036','P043') AND event = 'signal')),
  CHECK (event <> 'attempt' OR (page IN ('P010','P027') AND target = 'annual.pay'))
);
REVOKE ALL ON public.apogee_behavior_pilot_daily FROM PUBLIC;
COMMENT ON TABLE public.apogee_behavior_pilot_daily IS 'V2 daily aggregates, Sao Paulo calendar, restricted pilot vocabulary. No visitor or purchase identifiers.';
COMMIT;
