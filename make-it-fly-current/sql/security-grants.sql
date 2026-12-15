-- psql, after security.sql. Pre-existing dedicated forwarder login, no role inheritance.
-- Do not grant role creation, schema ownership or access to customer tables.
begin;
grant usage on schema apogee_security to apogee_web_runtime, apogee_forwarder;
grant insert(kind,actor,account,source,target,correlation) on apogee_security.outbox to apogee_web_runtime;
grant select(kind,occurred_at,delivered_at) on apogee_security.outbox to apogee_web_runtime;
grant select,insert,update(counter) on apogee_security.admin_key to apogee_web_runtime;
grant select,delete on apogee_security.enrollment to apogee_web_runtime;
grant select,delete,insert(member_id,token_id,client_id,operation,parameters) on apogee_security.mcp_pending to apogee_web_runtime;
grant select,insert,update,delete on apogee_security.challenge,apogee_security.verified to apogee_web_runtime;
grant select,update(delivered_at) on apogee_security.outbox to apogee_forwarder;
grant select on apogee_security.queue_size to apogee_forwarder,apogee_web_runtime;
commit;
