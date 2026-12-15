"""Independent Apogee security collector. Bind to loopback behind HTTPS only."""
import hashlib
import hmac
import json
import math
import os
import secrets
from urllib.parse import parse_qs
import re
import smtplib
import sqlite3
import ssl
import sys
import time
import uuid
from email.message import EmailMessage
from http.server import BaseHTTPRequestHandler, HTTPServer

KINDS = frozenset("""trap_hit config_denied admin_denied admin_verified login_failed login_ok
factor_failed object_denied scope_denied upload_denied stripe_invalid payment_mismatch payment_error
export_started export_ready export_failed csp_violation traffic_limited session_revoked admin_risk
role_input checkout_invalid role_changed management_changed invitation_changed factor_changed
access_changed payment_orphan profile_read account_blocked security_test""".split())
HOST = frozenset({"ssh_login","ssh_failures","host_changed","host_gap"})
IMMEDIATE = HOST | {"trap_hit", "role_changed", "management_changed", "factor_changed",
             "admin_risk", "payment_orphan", "payment_mismatch", "security_test", "export_failed"}
# Only high-priority incidents go to the independent backup mailbox.
CRITICAL = frozenset({"trap_hit","role_changed","management_changed","factor_changed","admin_risk",
    "export_risk","payment_orphan","payment_mismatch","host_changed","host_gap","app_missing",
    "missing","delay","billing_missing","queue_pressure","security_test"})
RULES = {
    "config_denied": (5, 600, "source"), "login_failed": (5, 600, "account"),
    "factor_failed": (3, 600, "actor"), "upload_denied": (5, 600, "source"),
    "stripe_invalid": (3, 300, None), "export_ready": (3,600,None),
    "payment_error": (3, 300, None), "scope_denied": (3, 600, "actor"),
    "admin_denied": (5, 600, "actor"), "role_input": (2, 600, "source"),
    "invitation_changed": (10,600,None), "profile_read": (30,300,None),
    "checkout_invalid": (5, 300, "source"), "csp_violation": (20, 300, None),
}
LABELS = {
    "export_ready":"Várias exportações em sequência", "export_failed":"Falha na exportação de dados",
    "profile_read":"Volume incomum de acessos a perfis", "invitation_changed":"Pico de alterações de convites",
    "app_missing":"O site deixou de responder ao monitor", "billing_missing":"Conciliação de pagamentos sem confirmação",
    "queue_pressure":"Fila de auditoria saturada ou com descartes",
    "ssh_login": "Autenticação SSH aceita", "ssh_failures": "Várias falhas de autenticação SSH",
    "host_changed": "Configuração de acesso da VPS alterada ou inicializada",
    "host_gap": "Sinal de segurança da VPS ausente",
    "trap_hit": "Rota-isca acessada", "config_denied": "Acessos a configurações recusados",
    "login_failed": "Falhas de login", "login_spray": "Tentativas em várias contas",
    "admin_risk": "Acesso administrativo após falhas", "export_risk": "Exportação após acesso administrativo recente",
    "traffic_limited": "Pico de requisições bloqueadas", "missing": "Sinal do encaminhador ausente",
    "delay": "Entrega de eventos atrasada", "role_changed": "Papel de conta alterado",
    "management_changed": "Delegação alterada", "factor_changed": "Chave de acesso alterada",
    "object_denied": "Acessos a objetos privados recusados", "payment_orphan": "Compra sem confirmação",
    "security_test": "Simulação semanal de segurança", "stripe_invalid": "Notificações de pagamento inválidas",
    "payment_mismatch": "Divergências de pagamento", "payment_error": "Erros no processamento de pagamentos",
    "factor_failed": "Falhas no segundo fator", "scope_denied": "Escopo de ferramenta recusado",
    "admin_denied": "Acessos administrativos recusados", "role_input": "Tentativa de alterar privilégios",
    "upload_denied": "Envios de arquivo recusados", "checkout_invalid": "Parâmetros de compra inválidos",
    "csp_violation": "Violações da política do navegador",
}

def connect(path, now):
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    db.executescript("""
      pragma journal_mode=WAL;
      create table if not exists event(
        id text primary key, ts integer, received integer, kind text, actor text, account text,
        source text, target text, correlation text, critical integer);
      create index if not exists event_time on event(kind,ts);
      create table if not exists pulse(service text primary key,seen integer);
      create table if not exists accepted(signature text primary key,ts integer);
      create table if not exists received_batch(id text primary key,digest text not null,ts integer not null);
      create table if not exists traffic(ts integer,n integer);
      create table if not exists incident(
        id text primary key, rule text, opened integer, last integer, hits integer,
        sent integer, ack integer, escalated integer, next_try integer default 0);
      create index if not exists by_rule on incident(rule,opened);
    """)
    with db:
        db.execute("insert or ignore into pulse values('web',?)", (now,))
    return db

def incident(db, rule, now):
    # One notification per rule per 15 minutes. Changes of severity use a separate rule.
    row = db.execute("select id from incident where rule=? and opened>? and ack is null order by opened desc limit 1",
                     (rule,now-900)).fetchone()
    if row:
        db.execute("update incident set hits=hits+1,last=? where id=?", (now,row[0]))
    else:
        db.execute("insert into incident(id,rule,opened,last,hits) values(?,?,?,?,1)",
                   (uuid.uuid4().hex,rule,now,now))

def classify(db, e, now):
    kind = e["kind"]
    if kind in IMMEDIATE:
        incident(db,kind,now)
    if kind in RULES:
        limit, window, field = RULES[kind]
        if field and not e[field]:
            return
        # Column names are fixed by RULES. No untrusted identifier enters the query.
        count = db.execute("select count(*) from event where kind=? and ts between ? and ?" +
            (f" and {field}=?" if field else ""),
            (kind,e["ts"]-window,e["ts"]) + ((e[field],) if field else ())).fetchone()[0]
        if count >= limit:
            incident(db,kind,now)
    if kind=="login_failed" and e["source"]:
        if db.execute("""select count(distinct account) from event where kind='login_failed'
          and source=? and ts between ? and ?""",(e["source"],e["ts"]-600,e["ts"])).fetchone()[0]>=20:
            incident(db,"login_spray",now)
    if kind=="admin_verified" and e["actor"]:
        if db.execute("""select 1 from event ok join event f on f.account=ok.account
          where ok.kind='login_ok' and ok.actor=? and ok.ts between ? and ?
          and f.kind='login_failed' and f.ts between ? and ok.ts group by ok.id having count(*)>=5""",
          (e["actor"],e["ts"]-900,e["ts"],e["ts"]-900)).fetchone():
            incident(db,"admin_risk",now)
    if kind=="object_denied" and e["actor"]:
        if db.execute("""select count(distinct target) from event where kind='object_denied'
          and actor=? and ts between ? and ?""",(e["actor"],e["ts"]-300,e["ts"])).fetchone()[0]>=10:
            incident(db,kind,now)
    if kind=="export_ready" and e["actor"] and db.execute("""select 1 from event where
      kind='admin_verified' and actor=? and ts between ? and ?""",(e["actor"],e["ts"]-300,e["ts"])).fetchone():
        incident(db,"export_risk",now)

def ingest(db, body, signature, key, now, service="web"):
    if service not in ("host","web"):
        raise ValueError()
    if len(key)<32 or len(body)>65536 or not hmac.compare_digest(
          hmac.new(key,body,hashlib.sha256).hexdigest(),signature):
        raise ValueError()
    data = json.loads(body)
    required={"service","at","events","blocked"}
    allowed=required|({"health","batch"} if service=="web" else set())
    if not isinstance(data,dict) or not required<=set(data)<=allowed or data["service"]!=service or type(data["at"]) is not int or abs(now-data["at"])>90:
        raise ValueError()
    if "batch" in data:
        batch=data["batch"]
        if not isinstance(batch,str) or str(uuid.UUID(batch))!=batch:
            raise ValueError()
    if type(data["blocked"]) is not int or not 0<=data["blocked"]<=1000000 or type(data["events"]) is not list or len(data["events"])>100:
        raise ValueError()
    with db:
        if not db.execute("insert or ignore into accepted values(?,?)",(signature,now)).rowcount:
            return
        db.execute("insert or replace into pulse(service,seen) values(?,?)",(service,now))
        if "health" in data:
            health=data["health"]
            if service!="web" or type(health) is not dict or not health.keys()<= {"app","billing","queue"}:
                raise ValueError()
            for probe,healthy in health.items():
                if type(healthy) is not bool:
                    raise ValueError()
                db.execute("insert or ignore into pulse values(?,?)",(probe,now))
                if healthy:
                    db.execute("update pulse set seen=? where service=?",(now,probe))
        if service=="host" and data["blocked"]:
            raise ValueError()
        if "batch" in data:
            # A retry can carry a fresh timestamp and health sample after a lost HTTP reply.
            # Keep its counters and events idempotent across process restarts of the receiver.
            content=json.dumps([data["blocked"],data["events"]],sort_keys=True,separators=(",",":"))
            digest=hashlib.sha256(content.encode()).hexdigest()
            if not db.execute("insert or ignore into received_batch values(?,?,?)",(batch,digest,now)).rowcount:
                if not db.execute("update received_batch set ts=? where id=? and digest=?",(now,batch,digest)).rowcount:
                    raise ValueError()
                return
        if data["blocked"]:
            db.execute("insert into traffic values(?,?)",(now,data["blocked"]))
            if db.execute("select sum(n) from traffic where ts>=?",(now-60,)).fetchone()[0]>=100:
                incident(db,"traffic_limited",now)
        inserted=[]
        for e in data["events"]:
            if set(e)!={"id","ts","kind","actor","account","source","target","correlation"} or e["kind"] not in (HOST if service=="host" else KINDS):
                raise ValueError()
            if type(e["ts"]) is not int or not now-90*86400<=e["ts"]<=now+90:
                raise ValueError()
            for field in ("actor","account","source","target"):
                if e[field] is not None and not re.fullmatch("[0-9a-f]{32}",e[field]):
                    raise ValueError()
            for field in ("id","correlation"):
                if str(uuid.UUID(e[field]))!=e[field]:
                    raise ValueError()
            if db.execute("""insert or ignore into event values
              (:id,:ts,:received,:kind,:actor,:account,:source,:target,:correlation,:critical)""",
              dict(e,received=now,critical=int(e["kind"] in IMMEDIATE))).rowcount:
                inserted.append(e)
        if any(e["ts"]<now-300 for e in inserted):
            incident(db,"delay",now)
        for e in inserted:
            classify(db,e,now)

def ack_settings():
    origin=os.environ["SECURITY_ACK_ORIGIN"]
    key=os.environ["SECURITY_ACK_KEY"].encode()
    if len(key)<32 or not re.fullmatch(r"https://[a-z0-9.-]+\.[a-z]{2,}",origin):
        raise ValueError()
    return origin,key

def ack_token(row):
    _,key=ack_settings()
    record=f'{row["id"]}.{row["opened"]+86400}'
    return record+"."+hmac.new(key,record.encode(),hashlib.sha256).hexdigest()

def acknowledge(db,token,now):
    if not re.fullmatch(r"[0-9a-f]{32}\.[0-9]{10}\.[0-9a-f]{64}",token):
        return False
    ref,deadline,_=token.split(".")
    if now>=int(deadline):
        return False
    with db:
        row=db.execute("select * from incident where id=? and ack is null",(ref,)).fetchone()
        if not row or not hmac.compare_digest(token,ack_token(row)):
            return False
        return db.execute("update incident set ack=? where id=? and ack is null",(now,ref)).rowcount==1

def mail(row, escalate):
    msg=EmailMessage()
    msg["From"]=os.environ["ALERT_FROM"]
    msg["To"]=os.environ["ALERT_BACKUP" if escalate else "ALERT_TO"]
    critical=row["rule"] in CRITICAL
    prefix="Crítico sem confirmação" if escalate else "Crítico" if critical else "Atenção"
    msg["Subject"]=f'Apogee · {prefix} · {LABELS[row["rule"]]}'
    origin,_=ack_settings()
    link=origin+"/confirmar#"+ack_token(row)
    note="Sem confirmação em 10 minutos, avisaremos a pessoa de reserva." if critical and not escalate else ""
    opened=time.strftime("%d/%m/%Y %H:%M UTC",time.gmtime(row["opened"]))
    msg.set_content(f'{LABELS[row["rule"]]}\nInício em {opened}\nOcorrências agrupadas {row["hits"]}\n'
      f'Referência {row["id"]}\n\nConfira o monitor independente e confirme a triagem. '
      f'Uma tentativa bloqueada por si só não comprova invasão.\n\n{note}\n'
      f'Confirmar recebimento\n{link}\n\nO link vale por 24 horas. Não encaminhe esta mensagem.')
    with smtplib.SMTP_SSL(os.environ["SMTP_HOST"],int(os.environ.get("SMTP_PORT","465")),
                          timeout=8,context=ssl.create_default_context()) as smtp:
        smtp.login(os.environ["SMTP_USER"],os.environ["SMTP_PASSWORD"])
        if smtp.send_message(msg):
            raise OSError("delivery refused")

def tick(db, now, notify=mail, *, clock=None):
    with db:
        signals={"host":"host_gap","web":"missing","app":"app_missing","billing":"billing_missing","queue":"queue_pressure"}
        for row in db.execute("select service from pulse where seen<=?",(now-180,)):
            incident(db,signals[row["service"]],now)
        db.execute("delete from accepted where ts<?",(now-300,))
        db.execute("delete from received_batch where ts<?",(now-300,))
        db.execute("delete from traffic where ts<?",(now-600,))
        db.execute("delete from event where received<? or (critical=0 and received<?)",(now-90*86400,now-30*86400))
        db.execute("delete from incident where last<? and ack is not null",(now-90*86400,))
    marks=",".join("?" for _ in CRITICAL)
    pending=db.execute(f"""select * from incident where ack is null and next_try<=?
      and (sent is null or (rule in ({marks}) and coalesce(sent,opened)<=? and escalated is null))
      order by (rule in ({marks})) desc,opened limit 12""",
      (now,*CRITICAL,now-600,*CRITICAL)).fetchall()
    for row in pending:
        attempted=row["sent"] is not None or row["next_try"]>0
        escalate=attempted and row["rule"] in CRITICAL and now-(row["sent"] or row["opened"])>=600 and not row["escalated"]
        if db.execute("select ack from incident where id=?",(row["id"],)).fetchone()[0]:
            continue
        try:
            notify(row,escalate)
        except Exception:
            retry=now+60
            if not escalate and row["rule"] in CRITICAL and row["escalated"] is None:
                retry=min(retry,row["opened"]+600)
            with db:
                db.execute("update incident set next_try=? where id=?",(retry,row["id"]))
            print("security_delivery_failed",file=sys.stderr,flush=True)
            continue
        # Start the full acknowledgement window after SMTP returns, even in a slow batch.
        delivered=math.ceil(clock()) if clock is not None else now
        with db:
            if escalate:
                # A successful backup delivery does not imply the primary succeeded.
                db.execute("update incident set escalated=?,next_try=? where id=?",
                           (delivered,delivered+30,row["id"]))
            else:
                db.execute("update incident set sent=?,next_try=? where id=?",(delivered,delivered+30,row["id"]))

class LocalServer(HTTPServer):
    def get_request(self):
        conn,addr=super().get_request()
        conn.settimeout(5)
        return conn,addr

class Receiver(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass
    def page(self,content,nonce):
        body=('<!doctype html><html lang="pt-BR"><meta charset="utf-8">'
              '<meta name="viewport" content="width=device-width,initial-scale=1">'
              '<title>Segurança da Apogee</title><main><h1>Segurança da Apogee</h1>'+
              content+'</main></html>').encode()
        self.send_response(200)
        self.send_header("Content-Security-Policy",f"default-src 'none'; script-src 'nonce-{nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header("Content-Type","text/html; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        # Keep Origin on a same-site form POST. The fragment never crosses the network.
        self.send_header("Referrer-Policy","same-origin")
        self.send_header("X-Robots-Tag","noindex")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path!="/confirmar":
            self.send_error(404)
            return
        nonce=secrets.token_urlsafe(24)
        self.page(f"""<p>Confirme que recebeu o alerta e vai verificar o ocorrido. O incidente continua registrado.</p>
          <form method="post" action="/confirmar">
          <input type="hidden" id="token" name="token">
          <button id="ack" disabled type="submit">Confirmar recebimento</button></form>
          <script nonce="{nonce}">
          const token=location.hash.slice(1);
          history.replaceState(null,'','/confirmar');
          document.getElementById('token').value=token;
          document.getElementById('ack').disabled=!token;
          </script>""",nonce)

    def do_POST(self):
        self.connection.settimeout(5)
        try:
            n=int(self.headers.get("Content-Length","0"))
            if self.path=="/confirmar":
                if (not 0<n<=256 or self.headers.get("Transfer-Encoding") or
                        self.headers.get("Origin")!=ack_settings()[0] or
                        self.headers.get_content_type()!="application/x-www-form-urlencoded"):
                    raise ValueError()
                fields=parse_qs(self.rfile.read(n).decode(),strict_parsing=True,max_num_fields=1)
                ok=acknowledge(self.server.db,fields["token"][0],int(time.time()))
                self.page("<p>Recebimento confirmado.</p>" if ok else "<p>Link inválido, expirado ou já utilizado.</p>",secrets.token_urlsafe(24))
                return
            if self.path!="/v1/events" or not 0<n<=65536 or self.headers.get("Transfer-Encoding"):
                raise ValueError()
            body=self.rfile.read(n)
            if len(body)!=n:
                raise ValueError()
            service=self.headers.get("X-Security-Service","web")
            ingest(self.server.db,body,self.headers.get("X-Security-Signature",""),
                   self.server.keys[service],int(time.time()),service)
        except (TypeError,ValueError,AttributeError,KeyError,RecursionError,OSError):
            self.send_error(400)
            return
        except sqlite3.Error:
            self.send_error(503)
            return
        self.send_response(204)
        self.end_headers()

def report(db,now):
    start=now-30*86400
    totals=db.execute("""select rule,count(*) as incidents,sum(hits) as hits,
      count(sent) as accepted,count(ack) as acknowledged,count(escalated) as escalated,
      max(sent-opened) as max_send_seconds,max(ack-opened) as max_ack_seconds
      from incident where opened>=? group by rule order by rule""",(start,)).fetchall()
    return {"window_days":30,"rules":[dict(row) for row in totals],
            "last_signal_age_seconds":{row["service"]:now-row["seen"] for row in db.execute("select * from pulse")},
            "unconfirmed":db.execute("select count(*) from incident where ack is null").fetchone()[0]}

def main(args):
    os.umask(0o077)
    now=int(time.time())
    db=connect(os.environ["SECURITY_STORE"],now)
    if args in (["receive"],["watch"]):
        ack_settings()
    if args==["receive"]:
        key=os.environ["SECURITY_FORWARD_KEY"].encode()
        if len(key)<32:
            raise ValueError("Missing collector key")
        server=LocalServer(("127.0.0.1",8791),Receiver)
        server.db, server.keys = db,{"web":key}
        if os.environ.get("SECURITY_HOST_KEY"):
            host_key=os.environ["SECURITY_HOST_KEY"].encode()
            if len(host_key)<32 or host_key==key:
                raise ValueError("Invalid host key")
            server.keys["host"]=host_key
            with db:
                db.execute("insert or ignore into pulse values('host',?)",(now,))
        server.serve_forever()
    elif args==["watch"]:
        if not os.environ.get("ALERT_BACKUP") or os.environ["ALERT_TO"].casefold()==os.environ["ALERT_BACKUP"].casefold():
            raise ValueError("Independent recipient required")
        while True:
            tick(db,int(time.time()),clock=time.time)
            time.sleep(20)
    elif args==["report"]:
        print(json.dumps(report(db,now),indent=2))
    elif args==["list"]:
        for row in db.execute("select id,rule,opened,hits,sent,escalated from incident where ack is null order by opened desc limit 100"):
            print(dict(row))
    elif len(args)==2 and args[0]=="ack":
        with db:
            if db.execute("update incident set ack=? where id=? and ack is null",(now,args[1])).rowcount!=1:
                raise ValueError("Incidente indisponível")
    else:
        raise SystemExit("receive | watch | list | report | ack ID")

if __name__=="__main__":
    main(sys.argv[1:])
