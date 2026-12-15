import hashlib
import hmac
import json
import unittest
import uuid
from unittest.mock import patch
import collector

class Alerts(unittest.TestCase):
    def setUp(self):
        self.now=1797300000
        self.db=collector.connect(":memory:",self.now)
        self.key=b"a"*32
        self.sent=[]
        self.addCleanup(self.db.close)

    def event(self,kind,**kw):
        return dict({"kind":kind,"id":str(uuid.uuid4()),"ts":self.now,
                     "actor":"a"*32,"source":"c"*32,"target":"b"*32,"account":"d"*32,
                     "correlation":str(uuid.uuid4())},**kw)

    def send(self,events,blocked=0,bad=False):
        data=dict(service="web",at=self.now,events=events,blocked=blocked)
        body=json.dumps(data).encode()
        sig=hmac.new(self.key,body,hashlib.sha256).hexdigest()
        collector.ingest(self.db,body,"bad" if bad else sig,self.key,self.now)

    def tick(self):
        collector.tick(self.db,self.now,lambda row,backup:self.sent.append((row["rule"],backup)))

    def test_honeypot_repeat_and_ack(self):
        events=[self.event("trap_hit") for _ in range(100)]
        self.send(events)
        self.send(events)
        self.tick()
        self.assertEqual(self.sent,[("trap_hit",False)])
        self.assertEqual(self.db.execute("select hits from incident").fetchone()[0],100)
        self.now+=600
        self.send([])
        self.tick()
        self.assertEqual(self.sent[-1],("trap_hit",True))
        self.assertEqual(len(self.sent),2)

    def test_signed_batch_retry_does_not_recount_or_accept_changed_content(self):
        batch = str(uuid.uuid4())
        event = self.event("trap_hit")

        def submit(identifier, blocked, events):
            data = dict(service="web", batch=identifier, at=self.now, events=events, blocked=blocked,
                        health={"app": True, "queue": True})
            body = json.dumps(data).encode()
            signature = hmac.new(self.key, body, hashlib.sha256).hexdigest()
            collector.ingest(self.db,body,signature,self.key,self.now)

        submit(batch,60,[event])
        self.now+=10
        submit(batch,60,[event])
        self.assertEqual(self.db.execute("select sum(n) from traffic").fetchone()[0],60)
        self.assertEqual(self.db.execute("select seen from pulse where service='app'").fetchone()[0],self.now)
        self.now+=1
        for bad in ((batch,61,[event]),(batch,60,[]),("invalid",60,[event]),(None,60,[])):
            with self.assertRaises(ValueError):
                submit(*bad)
        self.assertEqual(self.db.execute("select seen from pulse where service='app'").fetchone()[0],self.now-1)
        self.assertEqual(self.db.execute("select count(*) from event").fetchone()[0],1)
        self.assertEqual(self.db.execute("select count(*) from incident").fetchone()[0],1)
        self.now+=301
        self.tick()
        self.assertEqual(self.db.execute("select count(*) from received_batch").fetchone()[0],0)

    def test_no_secrets_and_invalid_mac(self):
        for evt,bad in [(self.event("trap_hit"),True),(self.event("login_failed",password="bad"),False),
                        (self.event("profile_read",source="private"),False),(self.event("other"),False)]:
            with self.assertRaises(ValueError):
                self.send([self.event("login_failed"),evt],bad=bad)
        self.assertEqual(self.db.execute("select count(*) from event").fetchone()[0],0)

    def test_grouped_config_and_traffic(self):
        self.send([self.event("config_denied")],10)
        self.tick()
        self.assertFalse(self.sent)
        self.send([self.event("config_denied") for _ in range(10)],500000)
        self.tick()
        self.assertCountEqual(self.sent,[("config_denied",False),("traffic_limited",False)])
        self.db.execute("update incident set ack=?",(self.now,))
        self.now+=700
        self.send([])
        self.tick()
        self.assertEqual(len(self.sent),2)

    def test_worker_alive_while_application_fails(self):
        for delay in (0,180):
            self.now+=delay
            data=dict(service="web",at=self.now,events=[],blocked=0,health=dict(app=False,billing=True))
            body=json.dumps(data).encode()
            collector.ingest(self.db,body,hmac.new(self.key,body,hashlib.sha256).hexdigest(),self.key,self.now)
            self.tick()
        self.assertEqual(self.sent,[("app_missing",False)])

    def test_delayed_first_attempt_still_gives_primary_ten_minutes_after_smtp(self):
        self.send([self.event("payment_mismatch")])
        self.now+=610
        self.send([])
        collector.tick(self.db,self.now,lambda row,backup:self.sent.append((row["rule"],backup)),
                       clock=lambda:self.now+17.5)
        self.now+=617
        self.send([])
        self.tick()
        self.assertEqual(self.sent,[("payment_mismatch",False)])
        self.now+=1
        self.tick()
        self.assertEqual(self.sent[-1],("payment_mismatch",True))
        self.assertEqual(len(self.sent),2)

    def test_backup_after_failed_primary_then_retry_primary_only_until_accepted(self):
        self.send([self.event("payment_mismatch")])
        def failure(*_): raise OSError()
        collector.tick(self.db,self.now,failure)
        self.now+=599
        self.send([])
        self.tick()
        self.assertEqual(self.sent,[("payment_mismatch",False)])

        self.send([self.event("role_changed")])
        collector.tick(self.db,self.now,failure)
        self.db.execute("update incident set ack=? where rule='payment_mismatch'",(self.now,))
        self.now+=599
        self.send([])
        collector.tick(self.db,self.now,failure)
        self.assertEqual(len(self.sent),1)
        self.now+=1
        self.tick()
        self.assertEqual(self.sent[-1],("role_changed",True))
        self.now+=40
        self.tick()
        self.now+=601
        self.send([])
        self.tick()
        self.assertEqual(self.sent[1:],[("role_changed",True),("role_changed",False)])

    def test_correlates_privileged_success(self):
        self.send([self.event("login_failed",actor=None) for _ in range(5)]+
                  [self.event("login_ok"),self.event("admin_verified"),self.event("export_ready")])
        self.tick()
        self.assertCountEqual([r for r,_ in self.sent],["login_failed","admin_risk","export_risk"])

    def test_outage_and_retry(self):
        self.now+=180
        def failure(*_): raise OSError()
        collector.tick(self.db,self.now,failure)
        self.now+=60
        self.tick()
        self.assertEqual(self.sent,[("missing",False)])

    def test_only_critical_after_ten_minutes_and_ack_stops_escalation(self):
        with patch.dict(collector.os.environ,dict(SECURITY_ACK_KEY="a"*40,SECURITY_ACK_ORIGIN="https://alerts.example.org")):
            self.send([self.event("trap_hit"),self.event("role_changed")],blocked=200)
            self.tick()
            row=self.db.execute("select * from incident where rule='trap_hit'").fetchone()
            token=collector.ack_token(row)
            self.assertFalse(collector.acknowledge(self.db,token[:-1]+"x",self.now))
            self.assertFalse(collector.acknowledge(self.db,token,self.now+86401))
            self.now+=599
            self.send([])
            self.tick()
            self.assertFalse(any(backup for _,backup in self.sent))
            self.assertTrue(collector.acknowledge(self.db,token,self.now))
            self.assertFalse(collector.acknowledge(self.db,token,self.now))
            self.now+=1
            self.tick()
            self.assertEqual([rule for rule,backup in self.sent if backup],["role_changed"])

    def test_email_composition_without_sending(self):
        with patch.dict(collector.os.environ,dict(ALERT_FROM="alerts@example.org",ALERT_TO="primary@example.org",
             SECURITY_ACK_KEY="a"*40,SECURITY_ACK_ORIGIN="https://alerts.example.org",
             ALERT_BACKUP="backup@example.org",SMTP_USER="dummy",SMTP_PASSWORD="fixture",SMTP_HOST="example.org")), \
             patch("collector.smtplib.SMTP_SSL") as smtp:
            sender=smtp.return_value.__enter__.return_value
            sender.send_message.return_value={}
            self.send([self.event("trap_hit")])
            collector.tick(self.db,self.now)
            m=sender.send_message.call_args.args[0]
            self.assertEqual(m["To"],"primary@example.org")
            self.assertNotIn("a"*32,m.get_content())
            self.assertIn("Rota-isca",m["Subject"])
            self.assertIn("https://alerts.example.org/confirmar#",m.get_content())
            self.now+=601
            self.send([])
            collector.tick(self.db,self.now)
            self.assertEqual(sender.send_message.call_args.args[0]["To"],"backup@example.org")

if __name__=="__main__":
    unittest.main()
