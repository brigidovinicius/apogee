import { readRequestBody } from "@/lib/request-body";
import { observe } from "@/lib/security/events";
import { applicationOrigin } from "@/lib/members/mail";
export const runtime = "nodejs";

export async function POST(request:Request) {
  const type=request.headers.get("content-type")?.split(";")[0];
  if (type!=="application/csp-report" || request.headers.get("sec-fetch-site")==="cross-site")
    return new Response(null,{status:415});
  try {
    const report=JSON.parse((await readRequestBody(request,8192)).toString("utf8"))["csp-report"];
    if (new URL(report["document-uri"]).origin!==applicationOrigin()) throw Error();
    // Do not store document URLs, query strings, blocked targets, code samples or stack traces.
    if (/^script-src(-elem|-attr)?$/.test(report["effective-directive"]))
      await observe("csp_violation",{headers:request.headers});
  } catch { return new Response(null,{status:400}); }
  return new Response(null,{status:204});
}
