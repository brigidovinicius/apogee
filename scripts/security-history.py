"""Run in the repository root. Never echo the scanner report, raw matches or Git contents."""
import datetime
import hashlib
import json
from pathlib import Path
import subprocess
import sys

def check():
    reviewed=json.loads(Path(__file__).with_name("security-reviewed.json").read_text())
    if not reviewed["owner"] or not reviewed["reason"] or datetime.date.today()>=datetime.date.fromisoformat(reviewed["expires"]):
        raise ValueError("Review required")
    if subprocess.check_output(["git","rev-parse","--is-shallow-repository"]).strip()!=b"false":
        raise ValueError("Incomplete clone")
    cmd=["gitleaks","git","--log-opts=HEAD","--no-banner","--no-color","--report-path","-",
         "--report-format","json","--exit-code","23","."]
    result=subprocess.run(cmd,capture_output=True,timeout=420)
    if result.returncode not in (0,23):
        raise RuntimeError()
    results=json.loads(result.stdout)
    if type(results) is not list or (result.returncode==23 and not results):
        raise ValueError()
    errors=0
    for entry in results:
        binding="\0".join(entry[k] for k in ("File","RuleID","Secret")).encode()
        if hashlib.sha256(binding).hexdigest() not in reviewed["bindings"]:
            errors+=1
            print("Revisar",entry["Commit"][:12],entry["RuleID"],"linha",int(entry["StartLine"]))
    print(f"Histórico verificado. {len(results)} ocorrências, {errors} pendentes.")
    return int(errors>0)

if __name__=="__main__":
    try:
        sys.exit(check())
    except Exception:
        sys.exit("Validação incompleta. Verifique o histórico, o scanner e a vigência das exceções.")
