"""Read-only host signals. The only state is a local cursor and hashes, never journal text."""
import hashlib
import hmac
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.parse import urlsplit
import uuid

FILES = ("/etc/ssh/sshd_config", "/etc/ssh/sshd_config.d/*.conf", "/etc/passwd",
         "/etc/group", "/etc/sudoers", "/etc/sudoers.d/*", "/etc/ufw/user*.rules",
         "/root/.ssh/authorized_keys*", "/home/*/.ssh/authorized_keys*",
         "/etc/systemd/system/ssh.socket.d/*.conf", "/etc/ssh/authorized_keys/*")

def baseline(root=Path("/")):
    digest=hashlib.sha256()
    for pattern in FILES:
        for path in sorted(root.glob(pattern[1:])):
            # Never follow a symlink under a writable home directory.
            if any(p.is_symlink() for p in (path,*path.parents)):
                raise ValueError()
            if not path.is_file():
                continue
            stat=path.stat()
            if stat.st_size>2**20:
                raise ValueError()
            digest.update(json.dumps([str(path),stat.st_uid,stat.st_gid,stat.st_mode]).encode())
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()

def summarize(lines):
    accepted=failures=0
    for line in lines:
        if line.startswith(("Accepted publickey for ","Accepted password for ",
                            "Accepted keyboard-interactive","Accepted hostbased for ")):
            accepted+=1
        if line.startswith(("Failed ","Invalid user ","maximum authentication attempts exceeded")):
            failures+=1
    return accepted,failures

def journal(start,end):
    cmd=["journalctl","--quiet","--no-pager","--output=cat","--since=@"+str(start),
         "--until=@"+str(end-1)+".999999","SYSLOG_IDENTIFIER=sshd","+","SYSLOG_IDENTIFIER=sshd-session"]
    with subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
                          text=True,errors="replace") as proc:
        counts=summarize(proc.stdout)
        if proc.wait()!=0:
            raise OSError()
        return counts

def payload(state,stamp,now,counts):
    kinds=[]
    if stamp!=state.get("stamp"):
        kinds.append("host_changed")
    if counts[0]:
        kinds.append("ssh_login")
    if counts[1]>=10:
        kinds.append("ssh_failures")
    if now-state["at"]>180:
        kinds.append("host_gap")
    events=[]
    for kind in kinds:
        ref=str(uuid.uuid5(uuid.NAMESPACE_OID,f'apogee|{state["at"]}|{kind}'))
        events.append(dict(id=ref,ts=now,kind=kind,actor=None,account=None,source=None,target=None,correlation=ref))
    return dict(service="host",at=now,events=events,blocked=0)

def deliver(data):
    dest=urlsplit(os.environ["SECURITY_COLLECTOR_URL"])
    key=os.environ["SECURITY_HOST_KEY"].encode()
    if len(key)<32 or dest.scheme!="https" or not dest.hostname or dest.username or dest.password or \
        dest.path!="/v1/events" or dest.query or dest.fragment:
        raise ValueError()
    body=json.dumps(data).encode()
    conn=http.client.HTTPSConnection(dest.hostname,dest.port or 443,timeout=8)
    try:
        conn.request("POST",dest.path,body,{"Content-Type":"application/json","X-Security-Service":"host",
            "X-Security-Signature":hmac.new(key,body,hashlib.sha256).hexdigest()})
        if conn.getresponse().status!=204:
            raise OSError()
    finally:
        conn.close()

def check(path,now):
    state=json.loads(path.read_text()) if path.exists() else {"at":now-60}
    if now<=state["at"]:
        raise ValueError()
    stamp=baseline()
    data=payload(state,stamp,now,journal(max(state["at"],now-3600),now))
    deliver(data)
    tmp=path.with_suffix(".tmp")
    tmp.write_text(json.dumps(dict(stamp=stamp,at=now)))
    tmp.replace(path)

if __name__=="__main__":
    os.umask(0o077)
    try:
        check(Path(os.environ["STATE_DIRECTORY"])/"cursor.json",int(time.time())-3)
    except Exception:
        sys.exit("security_host_check_failed")
