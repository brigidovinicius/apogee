import { createHash,randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";

const [action,member] = process.argv.slice(2);
if (!["enroll","revoke","exercise","prune"].includes(action) ||
    (["enroll","revoke"].includes(action) && !/^[A-Za-z0-9_-]{1,128}$/.test(member??"")) ||
    !process.env.SECURITY_OPERATOR_DB_URL) throw Error("Operação indisponível");
const sql=postgres(process.env.SECURITY_OPERATOR_DB_URL,{max:1,prepare:false,
  ssl:{ca:readFileSync(process.env.SECURITY_OPERATOR_CA,"utf8"),rejectUnauthorized:true}});
try {
  if (action==="exercise") await sql`insert into apogee_security.outbox(kind) values ('security_test')`;
  else if (action==="prune") {
    await sql.begin(async tx=>{
      await tx`delete from apogee_security.challenge where expires_at<=now()`;
      await tx`delete from apogee_security.mcp_pending where expires_at<=now()`;
      await tx`delete from apogee_security.enrollment where expires_at<=now()`;
      await tx`delete from apogee_security.verified where verified_at<=now()-interval '8 hours'`;
      await tx`delete from apogee_security.outbox where delivered_at<now()-interval '30 days'`;
    });
  } else await sql.begin(async tx=>{
    const [person]=await tx`select id,role,blocked,email_verified from public."user" where id=${member} for update`;
    if (!person) throw Error();
    await tx`delete from apogee_security.challenge where member_id=${member}`;
    await tx`delete from apogee_security.enrollment where member_id=${member}`;
    if (action==="revoke") {
      await tx`update apogee_security.admin_key set revoked_at=now() where member_id=${member} and revoked_at is null`;
      await tx`delete from public.session where user_id=${member}`;
      await tx`insert into apogee_security.outbox(kind) values('session_revoked')`;
    } else {
      if (!process.stdout.isTTY || person.role!=="admin" || person.blocked || !person.email_verified) throw Error();
      const code=randomBytes(32).toString("hex");
      const digest=createHash("sha256").update(code).digest("hex");
      await tx`insert into apogee_security.enrollment(member_id,digest,expires_at)
        values (${member},${digest},now()+interval '10 minutes')`;
      await tx`insert into apogee_security.outbox(kind) values('factor_changed')`;
      return code;
    }
  }).then(code=>{ if(code) process.stdout.write(code+"\n"); });
} catch {
  console.error("A operação de segurança não foi concluída.");
  process.exitCode=1;
} finally { await sql.end(); }
