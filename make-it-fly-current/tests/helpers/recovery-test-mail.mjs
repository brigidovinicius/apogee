// Loaded only by the isolated standalone test. No request leaves this process.
import { appendFileSync } from "node:fs";
import { join } from "node:path";

if (process.env.BETTER_AUTH_URL!=="https://localhost" || process.env.DATABASE_URL!=="postgres:///security_test"
    || !/^\/tmp\/apogee-security-[a-zA-Z0-9]+$/.test(process.env.PGHOST)
    || process.env.MEMBERS_RESEND_API_KEY!=="re_synthetic_no_network_recovery_test") throw Error("Fixture only");

globalThis.fetch = async (target, options) => {
  if (target!=="https://api.resend.com/emails" || options?.method!=="POST") throw Error("External access denied");
  const notice=JSON.parse(options.body);
  const recipient=notice.to?.length===1 && /^setup([12])@example\.test$/.exec(notice.to[0]);
  if (!recipient || notice.cc || notice.bcc || notice.from!=="Apogee <contato@apogee.community>") throw Error("Recipient");
  if (options.headers["Idempotency-Key"]?.startsWith("members-admin-recovery-")) {
    const type = notice.subject==="Apogee · Chave administrativa substituída"?"replacement"
      :notice.subject==="Apogee · Códigos de recuperação confirmados"?"confirmation":null;
    if (!type || notice.html || /(?:[a-f0-9]{4}-){3}|[a-f0-9]{16}|https?:/i.test(notice.text)) throw Error("Unsafe notice");
    appendFileSync(join(process.env.PGHOST,"notices"),recipient[1]+" "+type+"\n",{mode:0o600});
  }
  return Response.json({id:"synthetic"});
};
