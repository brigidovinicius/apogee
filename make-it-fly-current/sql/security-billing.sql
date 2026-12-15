-- Apply separately once the Radar and annual purchase schemas and a non-inheriting reader exist.
begin;
set local lock_timeout='4s';
-- Review checkout based on fe4e2ec5. Do not install against a newer catalogue.
do $$
begin
  if to_regclass('public.course_purchase') is not null then
    raise exception 'Review schema mismatch: use the security package covering all products';
  end if;
end $$;
create or replace view apogee_security.purchases with (security_barrier=true) as
select 'radar'::text as kind,session_id as ref,payment_intent_id as intent,amount,currency,
  price_id as price,product_id as product,livemode,null::text as subscription,null::text as customer,
  null::text as charge,null::timestamptz as period_start,null::timestamptz as period_end,updated_at
  from public.radar_purchase where status='paid'
union all
select 'annual',i.id,i.payment_intent_id,i.amount,i.currency,null,null,s.livemode,s.id,s.customer_id,
  i.charge_id,i.period_start,i.period_end,i.updated_at
  from public.community_invoice i join public.community_subscription s on s.id=i.subscription_id
  where i.status='paid' and not i.fraud_review_required and i.period_end>now();
revoke all on apogee_security.purchases from public;
grant usage on schema apogee_security to apogee_billing_monitor;
grant select on apogee_security.purchases to apogee_billing_monitor;
create table if not exists apogee_security.billing_health (
  singleton boolean primary key default true check(singleton),
  checked_at timestamptz not null default now()
);
grant insert,update,select on apogee_security.billing_health to apogee_billing_monitor;
grant select on apogee_security.billing_health to apogee_forwarder;
grant insert(kind,target,correlation) on apogee_security.outbox to apogee_billing_monitor;
commit;
