import { handleApplicationsExportGet } from "@/lib/application-export";

import { adminAuthorized } from "@/lib/admin-auth";
import { audit, observe } from "@/lib/security/events";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!adminAuthorized(request)) {
    await observe("admin_denied",{headers:request.headers});
    return new Response(null,{status:404});
  }
  const correlation = crypto.randomUUID();
  try {
    await audit("export_started",{correlation});
    const result = await handleApplicationsExportGet(request);
    await audit(result.ok?"export_ready":"export_failed",{correlation});
    return result;
  } catch {
    await observe("export_failed",{correlation});
    return new Response(null,{status:503});
  }
}
