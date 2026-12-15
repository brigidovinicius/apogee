import "server-only";
import { getSql } from "@/lib/members/db";
import { applicationOrigin } from "@/lib/members/mail";
import { accountToolSchemas, accountToolScopes, type AccountToolName } from "./account-schemas";
import { mcpEnabled, mcpResource } from "./config";

const writable = ["create_collection","update_collection","set_collection_opportunity","set_calendar_opportunity"];
type Grant = {clientId:string; accessDigest:string};

export async function requestConfirmation(userId:string,grant:Grant,name:AccountToolName,args:unknown) {
  if (!mcpEnabled() || !writable.includes(name) || !grant?.accessDigest) throw Error("Ação indisponível");
  const data=accountToolSchemas[name].parse(args);
  const [row]=await getSql()`insert into apogee_security.mcp_pending
      (member_id,token_id,client_id,operation,parameters)
    select t.user_id,t.id,t.client_id,${name},${JSON.stringify(data)}::jsonb
      from mcp_oauth_access_token t
      where t.user_id=${userId} and t.client_id=${grant.clientId} and t.token=${grant.accessDigest}
        and t.revoked is null and t.expires_at>now()
        and (select count(*) from apogee_security.mcp_pending where member_id=${userId} and expires_at>now())<10
    returning id`;
  if (!row) throw Error("Sem autorização vigente");
  return {status:"confirmation_required",message:"Abra a Apogee e confira a alteração. Nada foi alterado.",
    apogeeUrl:applicationOrigin()+"/membros/integracoes/mcp?confirmar="+row.id};
}

export async function pendingChange(userId:string,id:string,consume=false) {
  if (!mcpEnabled() || typeof id!=="string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return null;
  const sql=getSql();
  const [row]=await sql`select p.operation,p.parameters,c.name,t.scopes, g.scopes as approved
    from apogee_security.mcp_pending p
    join mcp_oauth_access_token t on t.id=p.token_id and t.user_id=p.member_id and t.client_id=p.client_id
    join mcp_oauth_client c on c.client_id=p.client_id
    join mcp_oauth_consent g on g.client_id=p.client_id and g.user_id=p.member_id
    join mcp_oauth_family f on f.id=t.authorization_code_id and f.user_id=p.member_id and f.client_id=p.client_id
    join "user" u on u.id=p.member_id
    where p.id=${id} and p.member_id=${userId} and p.expires_at>now() and not u.blocked
      and t.revoked is null and t.expires_at>now() and f.revoked_at is null
      and ${mcpResource()}=any(g.resources) and t.scopes <@ g.scopes limit 1`;
  if (!row || !writable.includes(row.operation)) return null;
  const name=row.operation as AccountToolName;
  if (!accountToolScopes[name].every(scope=>row.scopes.includes(scope) && row.approved.includes(scope))) return null;
  const args=accountToolSchemas[name].parse(row.parameters);
  if (consume) {
    const [used]=await sql`delete from apogee_security.mcp_pending where id=${id} and member_id=${userId}
      and expires_at>now() returning id`;
    if (!used) return null;
  }
  const summary=name==="create_collection" ? "Criar coleção" : name==="update_collection" ? "Alterar coleção" :
    "saved" in args ? (args.saved?"Salvar na agenda":"Remover da agenda") :
    "present" in args && args.present ? "Adicionar à coleção" : "Remover da coleção";
  return {name,args,summary,app:String(row.name??"Aplicativo")};
}
