"""Local TLS fixture for the Node/PostgreSQL security integration. No real mail accounts."""
import contextlib
import email.policy
from email.parser import BytesParser
import http.client
import os
from pathlib import Path
import re
import secrets
import socketserver
import ssl
import sys
import threading
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "security-monitor"))
import collector
import host

LOCAL = "127.0.0.1"
PRIMARY = "primary@example.test"
BACKUP = "backup@example.test"
ORIGIN = "https://monitor.example.test"


class Inbox(socketserver.StreamRequestHandler):
    def handle(self):
        self.connection.settimeout(5)
        self.wfile.write(b"220 local fixture\r\n")
        recipient = None
        for line in self.rfile:
            verb = line.upper().split(b" ")[0].strip()
            if verb == b"EHLO":
                self.wfile.write(b"250-local\r\n250 AUTH PLAIN\r\n")
            elif verb == b"AUTH":
                self.wfile.write(b"235 authenticated\r\n")
            elif verb == b"MAIL":
                self.wfile.write(b"250 ok\r\n")
            elif verb == b"RCPT":
                recipient = line.split(b"<")[1].split(b">")[0].decode()
                assert recipient in (PRIMARY, BACKUP)
                self.wfile.write(b"250 ok\r\n")
            elif verb == b"DATA":
                self.wfile.write(b"354 send\r\n")
                raw = bytearray()
                for part in self.rfile:
                    if part == b".\r\n":
                        break
                    raw.extend(part)
                    assert len(raw) < 16384
                message = BytesParser(policy=email.policy.default).parsebytes(raw)
                assert message["To"] == recipient
                assert not message.get("Cc") and not message.get("Bcc")
                assert not re.search(r"synthetic-private|192\.0\.2\.|private-user", message.get_content())
                self.server.messages.append((recipient, message["Subject"], message.get_content()))
                self.wfile.write(b"250 stored\r\n")
            elif verb == b"QUIT":
                self.wfile.write(b"221 bye\r\n")
                return
            else:
                raise AssertionError("unexpected SMTP operation")


class Receiver(collector.LocalServer):
    def finish_request(self, request, client_address):
        # Reopen SQLite on each request so duplicate detection must survive reconnects.
        with contextlib.closing(collector.connect("fixture.db", int(time.time()))) as self.db:
            super().finish_request(request, client_address)


def serve(stack, server, tls):
    stack.enter_context(server)
    server.socket = tls.wrap_socket(server.socket, server_side=True)
    thread = threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True)
    thread.start()
    stack.callback(thread.join, 2)
    stack.callback(server.shutdown)
    return server.server_address[1]


def run():
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain("fixture.crt", "fixture.key")
    os.environ.update(SSL_CERT_FILE=str(Path("fixture.crt").resolve()),
                      SECURITY_ACK_KEY=secrets.token_hex(32), SECURITY_ACK_ORIGIN=ORIGIN,
                      ALERT_FROM="test@example.test", ALERT_TO=PRIMARY, ALERT_BACKUP=BACKUP,
                      SMTP_HOST=LOCAL, SMTP_USER="fixture", SMTP_PASSWORD=secrets.token_hex(16),
                      SECURITY_HOST_KEY=secrets.token_hex(32))
    with contextlib.ExitStack() as stack:
        inbox = socketserver.TCPServer((LOCAL, 0), Inbox)
        inbox.messages = []
        os.environ["SMTP_PORT"] = str(serve(stack, inbox, tls))
        receiver = Receiver((LOCAL, 0), collector.Receiver)
        receiver.keys = {"web": os.environ["SECURITY_FORWARD_KEY"].encode(),
                         "host": os.environ["SECURITY_HOST_KEY"].encode()}
        port = serve(stack, receiver, tls)
        os.environ["SECURITY_COLLECTOR_URL"] = f"https://{LOCAL}:{port}/v1/events"
        print(port, flush=True)
        if sys.stdin.readline().strip() != "check":
            return
        now = int(time.time())
        host.deliver(host.payload({"at": now-60, "stamp": "before"}, "after", now, (1, 0)))
        db = stack.enter_context(contextlib.closing(collector.connect("fixture.db", now)))
        assert {row["service"] for row in db.execute("select service from pulse")} == {
            "web", "app", "billing", "queue", "host"}
        assert db.execute("select sum(n) from traffic").fetchone()[0] == 101
        assert db.execute("select count(*) from event where kind='trap_hit'").fetchone()[0] == 1
        assert db.execute("select count(*) from event where kind='admin_denied'").fetchone()[0] == 2
        assert db.execute("select hits from incident where rule='trap_hit'").fetchone()[0] == 1
        collector.tick(db, now)
        expected = ["trap_hit", "traffic_limited", "config_denied", "host_changed", "ssh_login"]
        assert len(inbox.messages) == len(expected)
        assert all(to == PRIMARY for to, _, _ in inbox.messages)
        for rule in expected:
            assert sum(subject.endswith(collector.LABELS[rule]) for _, subject, _ in inbox.messages) == 1
        body = next(body for _, subject, body in inbox.messages if subject.endswith(collector.LABELS["host_changed"]))
        token = body.split(ORIGIN+"/confirmar#")[1].split()[0]
        with contextlib.closing(http.client.HTTPSConnection(LOCAL, port, timeout=5)) as conn:
            conn.request("POST", "/confirmar", "token="+token, {
                "Origin": ORIGIN, "Content-Type": "application/x-www-form-urlencoded"})
            response = conn.getresponse()
            assert response.status == 200 and b"Recebimento confirmado" in response.read()
        # Advance the watcher clock without introducing an unrelated heartbeat outage.
        with db:
            db.execute("update pulse set seen=?", (now+599,))
        collector.tick(db, now+599)
        assert len(inbox.messages) == len(expected)
        collector.tick(db, now+600)
        collector.tick(db, now+660)
        assert len(inbox.messages) == len(expected)+1
        recipient, subject, _ = inbox.messages[-1]
        assert recipient == BACKUP and subject.endswith(collector.LABELS["trap_hit"])
        print("ok", flush=True)


if __name__ == "__main__":
    run()
