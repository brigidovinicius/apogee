import hashlib
import hmac
import json
import unittest
import host
import collector

class Host(unittest.TestCase):
    def test_host_redaction_and_alerts(self):
        now=1797300000
        db=collector.connect(":memory:",now)
        self.addCleanup(db.close)
        counts=host.summarize(["Accepted publickey for sample-user from private-host"]+
                               ["Failed password for sample-user"]*10)
        self.assertEqual(counts,(1,10))
        data=host.payload({"at":now-60,"stamp":"before"},"after",now,counts)
        body=json.dumps(data).encode()
        self.assertNotIn(b"sample-user",body)
        self.assertNotIn(b"private-host",body)
        key=b"h"*32
        sig=hmac.new(key,body,hashlib.sha256).hexdigest()
        with self.assertRaises(ValueError):
            collector.ingest(db,body,sig,key,now)
        collector.ingest(db,body,sig,key,now,"host")
        sent=[]
        collector.tick(db,now,lambda row,_:sent.append(row["rule"]))
        self.assertCountEqual(sent,["ssh_login","ssh_failures","host_changed"])
        self.assertEqual(host.payload({"at":now-60,"stamp":"unchanged"},"unchanged",now,(0,2))["events"],[])
        db.execute("update pulse set seen=? where service='web'",(now+180,))
        collector.tick(db,now+180,lambda row,_:sent.append(row["rule"]))
        self.assertEqual(sent[-1],"host_gap")
