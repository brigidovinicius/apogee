-- Apply before the web release. Existing purchases remain unclassified.
-- Only the two public payment-link editions are permitted, never a click ID.
alter table public.course_purchase
  add column if not exists offer_code text
  constraint course_purchase_offer_code_check check (offer_code in ('E14','R01'));
