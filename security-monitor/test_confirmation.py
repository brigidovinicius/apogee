import hashlib
import hmac
import http.client
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import uuid
import collector

class Confirmation(unittest.TestCase):
    def test_only_explicit_button_acknowledges_an_alert(self):
        now=int(time.time())
        key=b"w"*32
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ,{
                "SECURITY_ACK_KEY":"k"*32,"SECURITY_ACK_ORIGIN":"https://alerts.example.org"}):
            store=str(Path(folder)/"unit.sqlite")
            db=collector.connect(store,now)
            with collector.LocalServer(("127.0.0.1",0),collector.Receiver) as server:
                def serve():
                    server.keys={"web":key}
                    server.db=collector.connect(store,now)
                    try:
                        server.serve_forever(poll_interval=0.05)
                    finally:
                        server.db.close()
                thread=threading.Thread(target=serve,daemon=True)
                thread.start()
                def request(method,path,data=None,headers=None):
                    conn=http.client.HTTPConnection("127.0.0.1",server.server_port,timeout=5)
                    try:
                        conn.request(method,path,data,headers or {})
                        response=conn.getresponse()
                        if method=="GET":
                            self.assertEqual(response.getheader("Referrer-Policy"),"same-origin")
                        return response.status,response.read().decode()
                    finally:
                        conn.close()
                try:
                    event=dict(id=str(uuid.uuid4()),kind="trap_hit",actor=None,target=None,
                               account=None,source=None,ts=now,correlation=str(uuid.uuid4()))
                    body=json.dumps(dict(service="web",at=now,events=[event],blocked=0)).encode()
                    signature=hmac.new(key,body,hashlib.sha256).hexdigest()
                    self.assertEqual(request("POST","/v1/events",body,{"X-Security-Signature":signature})[0],204)
                    sent=[]
                    collector.tick(db,now,lambda row,backup:sent.append(collector.ack_token(row)))
                    self.assertEqual(len(sent),1)
                    status,page=request("GET","/confirmar")
                    self.assertEqual(status,200)
                    self.assertIn("Confirmar recebimento",page)
                    self.assertNotIn(sent[0],page)
                    form="token="+sent[0]
                    headers={"Origin":"https://wrong.example.org","Content-Type":"application/x-www-form-urlencoded"}
                    self.assertEqual(request("POST","/confirmar",form,headers)[0],400)
                    headers["Origin"]="null"
                    self.assertEqual(request("POST","/confirmar",form,headers)[0],400)
                    self.assertIsNone(db.execute("select ack from incident").fetchone()[0])
                    headers["Origin"]=os.environ["SECURITY_ACK_ORIGIN"]
                    if os.environ.get("APOGEE_BROWSER_TEST_MODULE"):
                        subprocess.run(["node",str(Path(__file__).with_name("confirmation-browser.cjs"))],
                            input=json.dumps({"port":server.server_port,"token":sent[0]}),
                            text=True,check=True,timeout=45)
                        self.assertIsNotNone(db.execute("select ack from incident").fetchone()[0])
                    else:
                        self.assertIn("Recebimento confirmado",request("POST","/confirmar",form,headers)[1])
                    self.assertIn("já utilizado",request("POST","/confirmar",form,headers)[1])
                    db.execute("update pulse set seen=?",(now+601,))
                    collector.tick(db,now+601,lambda *_:self.fail("Reserva acionada após confirmação"))
                finally:
                    server.shutdown()
                    thread.join(timeout=5)
                    db.close()
