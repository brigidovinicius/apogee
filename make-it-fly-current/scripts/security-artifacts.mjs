import { createReadStream } from "node:fs";
import { readdir } from "node:fs/promises";
import { resolve, join, basename } from "node:path";
import { pathToFileURL } from "node:url";

const credential = /(?:[sr]k_(?:live|test)_[A-Za-z0-9]{18,}|whsec_[a-zA-Z0-9]{20,}|sk-(?:proj-)?[A-Za-z0-9_-]{32,}|AIza[A-Za-z0-9_-]{35}|gh[pousr]_[A-Za-z0-9_]{30,}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|postgres(?:ql)?:\/\/[^/\s:@]{1,128}:[^/\s@]{1,256}@)/;
const prohibited = /\bNEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|PRIVATE|PASSWORD|ACCESS_TOKEN|API_KEY|DATABASE_URL|CREDENTIAL|SERVICE_ROLE)/;
export function inspectContent(content, markers=[]) {
  if (credential.test(content) || prohibited.test(content) || markers.some(s=>s && content.includes(s)))
    throw Error("Possível credencial em conteúdo público. Publicação bloqueada.");
}

async function walk(path, rendered, markers) {
  let count=0;
  for (const item of await readdir(path,{withFileTypes:true})) {
    const name=join(path,item.name);
    if (item.isSymbolicLink() || /^(?:\.env(?:\..*)?|\.git|.*\.(?:bak|sql|pem|key|p12|old))$/i.test(item.name))
      throw Error("Arquivo proibido no conteúdo público");
    if (item.isDirectory()) { count+=await walk(name,rendered,markers); continue; }
    if (rendered && !/\.(?:html|json|rsc|body|meta|txt|xml|segment\.rsc)$/i.test(basename(name))) continue;
    if (!item.isFile()) throw Error("Objeto público inválido");
    let tail="";
    for await (const chunk of createReadStream(name,{encoding:"latin1"})) {
      const part=tail+chunk;
      inspectContent(part,markers);
      tail=part.slice(-2048);
    }
    count++;
  }
  return count;
}

export async function checkArtifacts(root,env=process.env) {
  const markers=[];
  for (const [key,value] of Object.entries(env)) {
    if (prohibited.test(key)) throw Error("Variável de ambiente pública proibida");
    if (/(?:SECRET|PASSWORD|API_KEY|WEBHOOK_KEY|ACCESS_TOKEN|DATABASE_URL|SECURITY_HMAC|FORWARD_KEY)/.test(key)
         && value && value.length>=12) {
      if (value.length>2048) throw Error("Requer verificação segura de chave longa");
      markers.push(value,encodeURIComponent(value),Buffer.from(value).toString("base64").slice(0,2048));
    }
  }
  const assets=await walk(join(root,".next/static"),false,markers);
  if (!assets) throw Error("Build sem arquivos públicos");
  const pages=await walk(join(root,".next/server/app"),true,markers);
  const files=await walk(join(root,"public"),false,markers);
  return {assets,pages,files};
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try { console.log(await checkArtifacts(process.cwd())); }
  catch { console.error("A verificação de segredos e arquivos públicos falhou."); process.exitCode=1; }
}
