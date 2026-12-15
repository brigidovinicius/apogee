#!/bin/bash
# Somente no Mac do operador. O código não entra em argumentos, histórico, arquivos ou mensagens.
set -eu
umask 077
exec /usr/bin/python3 -B - "$@" <<'PY'
import hashlib
import json
import os
import re
import secrets
import subprocess
import sys

def digest(s):
    return hashlib.sha256(s.encode("utf8")).hexdigest()

fingerprint = """encode(sha256(convert_to(jsonb_build_array(id,username,email)::text,'UTF8')),'hex')"""
eligible = """role='admin' and email_verified and not blocked and username ~ '^[a-zA-Z0-9_.-]{1,60}$'"""
listing = f"""begin read only;
select json_build_object('account',username,'fingerprint',{fingerprint})
from public."user" where {eligible} order by username;
commit;"""

def issue(identity, code_hash):
    if not all(re.fullmatch(r"[a-f0-9]{64}",v) for v in (identity,code_hash)):
        raise ValueError()
    return f"""begin;
set local lock_timeout='3s';
set local statement_timeout='5s';
do $body$
declare recipient text;
begin
  select id into strict recipient from public."user" where {eligible}
    and {fingerprint}='{identity}' for update;
  if (select count(*) from apogee_security.admin_key where member_id=recipient and revoked_at is null)>=6 then
    raise exception 'limit';
  end if;
  delete from apogee_security.enrollment where member_id=recipient;
  delete from apogee_security.challenge where member_id=recipient and purpose='register';
  insert into apogee_security.enrollment(member_id,digest,expires_at)
    values(recipient,'{code_hash}',now()+interval '10 minutes');
end $body$;
commit;
select 'ready';"""

def query(sql):
    cmd=["/usr/bin/ssh","-T","-o","BatchMode=yes","-o","ConnectTimeout=10",
         "-o","StrictHostKeyChecking=yes","apogee-vps",
         """test "$(hostname)" = srv1439756 &&
           docker exec -i apogee-membros-postgres-1 psql -X -v ON_ERROR_STOP=1 -qAt -U postgres -d apogee_membros"""]
    return subprocess.run(cmd,input=sql+"\n",text=True,check=True,timeout=25,capture_output=True).stdout.strip()

def dialog(script):
    return subprocess.run(["/usr/bin/osascript","-"],input=script,text=True,check=True,
                          capture_output=True).stdout.strip()

def select_script(names):
    if not names or not all(re.fullmatch(r"[a-zA-Z0-9_.-]{1,60}",n) for n in names):
        raise ValueError()
    choices = "{" + ", ".join(json.dumps("@"+n) for n in names) + "}"
    return f'''activate
set selectedAccount to choose from list {choices} with title "Apogee · Autorizar uma chave" with prompt "Confira o @ na tela do administrador. A nova autorização cancela o código anterior dessa conta." OK button name "Gerar código" cancel button name "Cancelar"
if selectedAccount is false then return ""
return item 1 of selectedAccount'''

def show_script(account, code):
    if not re.fullmatch(r"@[a-zA-Z0-9_.-]{1,60}",account) or not re.fullmatch(r"[a-f0-9]{64}",code):
        raise ValueError()
    return f'''activate
display dialog "Código de {account} para www.apogee.community/admin/confirmar. Copie com ⌘C e entregue em particular ao titular. Válido por 10 minutos e para um único cadastro." default answer "{code}" with title "Apogee · Código privado" buttons {{"Fechar"}} default button "Fechar" giving up after 600
return ""'''

def main():
    if sys.argv[1:] == ["--testar"]:
        code=secrets.token_hex(32)
        assert code not in issue("b"*64,digest(code))
        assert "Gerar código" in select_script(["admin1","admin2"])
        assert "return \"\"" in show_script("@admin1",code)
        print("Verificação local concluída. Nenhum código foi emitido.")
        return
    if sys.argv[1:] or not sys.stdout.isatty() or not os.path.exists("/usr/bin/osascript"):
        raise ValueError()
    accounts=[json.loads(row) for row in query(listing).splitlines()]
    by_name={"@"+r["account"]:r["fingerprint"] for r in accounts}
    if len(by_name)!=2:
        raise ValueError()
    account=dialog(select_script([r["account"] for r in accounts]))
    if not account:
        return
    code=secrets.token_hex(32)
    if query(issue(by_name[account],digest(code)))!="ready":
        raise ValueError()
    dialog(show_script(account,code))
    print("Janela fechada. Confira o resultado na página de chaves da conta.")

try:
    main()
except Exception:
    print("Operação interrompida. Confira o acesso à VPS e as duas contas antes de tentar novamente.",file=sys.stderr)
    sys.exit(1)
PY
