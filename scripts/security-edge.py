"""Sequential local integration check. Only disposable loopback servers are used."""
import contextlib
import http.client
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import threading
import time
import unittest

SITE = Path(__file__).resolve().parents[1] / "make-it-fly-current" / "infra" / "site"
LOOPBACK = "127.0.0.1"


def port():
    with socket.socket() as s:
        s.bind((LOOPBACK, 0))
        return s.getsockname()[1]


def replace(text, old, new, count=1):
    if text.count(old) != count:
        raise AssertionError("Unexpected proxy configuration")
    return text.replace(old, new)


@contextlib.contextmanager
def running(command, env, directory):
    log = directory / (Path(command[0]).name + ".log")
    with log.open("wb") as dest, subprocess.Popen(command, env=env, cwd=directory,
            stdout=dest, stderr=dest, stdin=subprocess.DEVNULL) as child:
        try:
            yield child
        finally:
            if child.poll() is None:
                child.terminate()
            child.wait(timeout=8)


def request(peer, path, method="GET"):
    conn = http.client.HTTPConnection(LOOPBACK, peer, timeout=3)
    try:
        conn.request(method, path, headers={"Connection": "close"})
        response = conn.getresponse()
        response.read()
        return response.status, dict((key.lower(), val) for key, val in response.getheaders())
    finally:
        conn.close()


def ready(child, peer):
    for _ in range(100):
        if child.poll() is not None:
            raise RuntimeError("Proxy exited before readiness")
        try:
            if request(peer, "/__edge_health")[0] == 204:
                return
        except OSError:
            pass
        time.sleep(0.05)
    raise RuntimeError("No local proxy health response")


class Edge(unittest.TestCase):
    def test_limits_and_redaction(self):
        calls = []

        class Application(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                calls.append((self.path, self.headers.get("X-Apogee-Client-IP")))
                status = {"/admin": 307, "/api/internal/config-denied": 404}.get(self.path, 204)
                self.send_response(status)
                self.end_headers()

            do_POST = do_GET

        ng = os.environ.get("NGINX_BIN", "nginx")
        cd = os.environ.get("CADDY_BIN", "caddy")
        with contextlib.ExitStack() as stack:
            directory = Path(stack.enter_context(tempfile.TemporaryDirectory()))
            env = {"HOME": str(directory), "PATH": os.environ["PATH"], "XDG_CONFIG_HOME": str(directory),
                   "XDG_DATA_HOME": str(directory), "APOGEE_UPSTREAM": "edge:8080"}
            if "DYLD_LIBRARY_PATH" in os.environ:
                env["DYLD_LIBRARY_PATH"] = os.environ["DYLD_LIBRARY_PATH"]
            app = stack.enter_context(HTTPServer((LOOPBACK, 0), Application))
            thread = threading.Thread(target=app.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
            thread.start()
            stack.callback(thread.join, 2)
            stack.callback(app.shutdown)
            udp = stack.enter_context(socket.socket(socket.AF_INET, socket.SOCK_DGRAM))
            udp.bind((LOOPBACK, 0))
            udp.settimeout(0.35)
            edge = port()
            front = port()
            self.assertNotEqual(edge, front)

            # Same rates, classifications, routing, error pages and log formats as the release.
            conf = (SITE / "security-nginx.conf").read_text()
            conf = replace(conf, "listen 8080;", f"listen {LOOPBACK}:{edge};")
            conf = replace(conf, "security-forwarder:5514", f"{LOOPBACK}:{udp.getsockname()[1]}", 2)
            conf = replace(conf, "web:3000", f"{LOOPBACK}:{app.server_port}")
            conf = replace(conf, "resolver 127.0.0.11 valid=10s ipv6=off;", "")
            conf = conf.replace("/tmp/", str(directory) + "/")
            nginx_conf = directory / "edge.conf"
            nginx_conf.write_text(conf)
            nginx = [ng, "-p", str(directory), "-e", "stderr", "-c", str(nginx_conf)]
            subprocess.run(nginx + ["-t"], env=env, check=True, cwd=directory)

            # Parse the deployment input first. Run only the app block on loopback, with no TLS or admin.
            site = SITE / "Caddyfile"
            subprocess.run([cd, "adapt", "--config", str(site), "--adapter", "caddyfile"],
                           env=env, cwd=directory, check=True, stdout=subprocess.DEVNULL)
            web = site.read_text().split("\nwww.apogee.community {")
            self.assertEqual(len(web), 2)
            testsite = directory / "Caddyfile"
            testsite.write_text("{\nadmin off\nauto_https off\npersist_config off\n}\n"
                + f"http://{LOOPBACK}:{front} {{\n  bind {LOOPBACK}\n" + web[1])
            env["APOGEE_UPSTREAM"] = f"{LOOPBACK}:{edge}"
            proxy = stack.enter_context(running(nginx + ["-g", "daemon off; master_process off;"], env, directory))
            ready(proxy, edge)
            gateway = stack.enter_context(running([cd, "run", "--config", str(testsite),
                                                  "--adapter", "caddyfile"], env, directory))
            ready(gateway, front)
            self.assertEqual(request(edge, "/ordinary")[0], 403)
            self.assertEqual(request(front, "/.env?marker=synthetic")[0], 404)
            self.assertEqual(calls, [("/api/internal/config-denied", LOOPBACK)])
            self.assertEqual(request(front, "/admin")[0], 307)
            baseline = len(calls)
            series = [request(front, "/api/gallery", "POST") for _ in range(18)]
            accepted = sum(status == 204 for status, _ in series)
            blocked = [headers for status, headers in series if status == 429]
            self.assertGreater(accepted, 0)
            self.assertGreater(len(blocked), 0)
            self.assertEqual(accepted + len(blocked), len(series))
            self.assertEqual(len(calls) - baseline, accepted)
            for headers in blocked:
                self.assertEqual(headers.get("retry-after"), "10")
                self.assertEqual(headers.get("cache-control"), "no-store")
            self.assertEqual(request(front, "/api/stripe/webhook", "POST")[0], 204)
            self.assertEqual(request(front, "/_next/static/example.js")[0], 204)
            messages = []
            for _ in range(24):
                try:
                    messages.append(udp.recv(2048))
                except socket.timeout:
                    break
            self.assertTrue(any(b"adminredirect: 1" in msg for msg in messages))
            self.assertTrue(any(b"throttle: 1" in msg for msg in messages))
            for msg in messages:
                self.assertLessEqual(len(msg), 128)
                self.assertNotRegex(msg, rb"(/|127[.]0[.]0[.]1|synthetic)")
            print(f"Local fixture: {accepted} accepted, {len(blocked)} limited, {len(messages)} counters")


class CollectorEdge(unittest.TestCase):
    def test_private_ingestion_and_public_confirmation(self):
        import hashlib
        import hmac
        import json
        import secrets
        import ssl
        import sys
        import uuid
        from unittest.mock import patch
        monitor = Path(__file__).resolve().parents[1] / "security-monitor"
        sys.path.insert(0, str(monitor))
        try:
            import collector
        finally:
            sys.path.pop(0)
        origin = "https://alerts.example.test"
        key = secrets.token_bytes(32)
        seen = []

        class Handler(collector.Receiver):
            def do_POST(self):
                seen.append(set(header.lower() for header in self.headers.keys()))
                super().do_POST()

        class Local(collector.LocalServer):
            def finish_request(self, request, client_address):
                with contextlib.closing(collector.connect(database, int(time.time()))) as self.db:
                    super().finish_request(request, client_address)

        with contextlib.ExitStack() as stack:
            stack.enter_context(patch.dict(os.environ, {"SECURITY_ACK_ORIGIN": origin,
                                                        "SECURITY_ACK_KEY": secrets.token_hex(32)}))
            directory = Path(stack.enter_context(tempfile.TemporaryDirectory()))
            database = str(directory / "events.db")
            db = stack.enter_context(contextlib.closing(collector.connect(database, int(time.time()))))
            app = stack.enter_context(Local((LOOPBACK, 0), Handler))
            app.keys = {"web": key}
            thread = threading.Thread(target=app.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
            thread.start()
            stack.callback(thread.join, 2)
            stack.callback(app.shutdown)
            env = {"HOME": str(directory), "PATH": os.environ["PATH"]}
            if "DYLD_LIBRARY_PATH" in os.environ:
                env["DYLD_LIBRARY_PATH"] = os.environ["DYLD_LIBRARY_PATH"]
            (directory / "openssl.cnf").write_text(
                "[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=127.0.0.1\n"
                "[ext]\nsubjectAltName=IP:127.0.0.1\nbasicConstraints=critical,CA:true\n")
            subprocess.run(["openssl", "req", "-x509", "-nodes", "-days", "1", "-newkey", "rsa:2048",
                            "-config", "openssl.cnf", "-keyout", "privkey.pem", "-out", "fullchain.pem"],
                           env=env, cwd=directory, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            tls = ssl.create_default_context(cafile=str(directory / "fullchain.pem"))
            conf = (monitor / "collector-nginx.conf").read_text()
            conf = replace(conf, "alerts.example.invalid", "alerts.example.test")
            conf = replace(conf, "/etc/apogee-security/tls/", str(directory)+"/", 2)
            conf = replace(conf, "/etc/apogee-security/collector-sources.conf", str(directory / "peers.conf"))
            conf = replace(conf, "127.0.0.1:8791", f"127.0.0.1:{app.server_port}", 2)
            nginx_path = directory / "monitor.conf"
            nginx = [os.environ.get("NGINX_BIN", "nginx"), "-p", str(directory),
                     "-e", "stderr", "-c", str(nginx_path)]
            now = int(time.time())
            data = json.dumps({"service": "web", "at": now, "blocked": 0, "events": [
                dict(id=str(uuid.uuid4()), ts=now, correlation=str(uuid.uuid4()), kind="trap_hit",
                     account=None, source=None, actor=None, target=None)]}).encode()
            signature = hmac.new(key, data, hashlib.sha256).hexdigest()
            event_headers = {"X-Security-Signature": signature, "Content-Type": "application/json"}
            for allow in (False, True):
                front = port()
                (directory / "peers.conf").write_text("allow 127.0.0.1;" if allow else "")
                server = replace(conf, "listen 443 ssl", f"listen {LOOPBACK}:{front} ssl")
                scratch = "".join(f"{name}_temp_path {directory}/{name};\n" for name in
                                  ("client_body", "proxy", "fastcgi", "uwsgi", "scgi"))
                nginx_path.write_text("pid monitor.pid; events {} http {\n"+scratch+server+"\n}")
                subprocess.run(nginx+["-t"], env=env, cwd=directory, check=True)
                with running(nginx+["-g", "daemon off; master_process off;"], env, directory) as child:
                    def call(path, method="GET", body=None, **extra):
                        headers = {"Host": "alerts.example.test", "Authorization": "synthetic-private",
                                   "Cookie": "synthetic-private", **extra}
                        with contextlib.closing(http.client.HTTPSConnection(LOOPBACK, front,
                                context=tls, timeout=4)) as connection:
                            connection.request(method, path, body, headers)
                            res = connection.getresponse()
                            return res.status, res.read(), res.headers

                    for _ in range(60):
                        self.assertIsNone(child.poll())
                        try:
                            self.assertEqual(call("/")[0], 404)
                            break
                        except ConnectionRefusedError:
                            time.sleep(0.05)
                    else:
                        self.fail("monitor proxy startup")
                    code = call("/v1/events", "POST", data, **event_headers)[0]
                    if not allow:
                        self.assertEqual(code, 403)
                        self.assertEqual(seen, [])
                        self.assertEqual(call("/confirmar")[0], 200)
                        continue
                    self.assertEqual(code, 204)
                    self.assertEqual(call("/v1/events")[0], 405)
                    self.assertEqual(call("/v1/events", "POST", b"x"*65537)[0], 413)
                    self.assertEqual(call("/v1/events", "POST", data)[0], 400)
                    self.assertEqual(call("/confirmar?token=prohibited")[0], 400)
                    self.assertEqual(call("/confirmar", "POST", b"x"*257)[0], 413)
                    self.assertEqual(call("/confirmar", "DELETE")[0], 405)
                    self.assertEqual(call("/confirmar", Host="other.example.test")[0], 404)
                    status, page, headers = call("/confirmar")
                    self.assertEqual(status, 200)
                    self.assertIn(b"Confirmar recebimento", page)
                    self.assertEqual(headers["Cache-Control"], "no-store")
                    self.assertEqual(headers["Referrer-Policy"], "no-referrer")
                    row = db.execute("select * from incident where rule='trap_hit'").fetchone()
                    self.assertIsNone(row["ack"])
                    form = "token=" + collector.ack_token(row)
                    args = {"Content-Type": "application/x-www-form-urlencoded"}
                    self.assertEqual(call("/confirmar", "POST", form, Origin="https://other.example.test", **args)[0], 400)
                    self.assertIn(b"Recebimento confirmado", call("/confirmar", "POST", form, Origin=origin, **args)[1])
                    self.assertIsNotNone(db.execute("select ack from incident").fetchone()[0])
                    self.assertEqual(len(seen), 4)
                    self.assertTrue(all(not names.intersection({"cookie", "authorization"}) for names in seen))


if __name__ == "__main__":
    unittest.main()
