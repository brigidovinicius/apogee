import { isRadarAdminConsumerAuthorized } from "@/lib/auth/radar-admin-consumer";
import { queueEditorialImport } from "@/lib/discovery/editorial-intake";
import { parseManualCsv } from "@/lib/ingestion/import-csv";
import { readLimitedBody } from "@/lib/security";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!isRadarAdminConsumerAuthorized(request)) {
    return Response.json({ error: "Não autorizado" }, { status: 401, headers });
  }
  let csv: string;
  try {
    csv = (await readLimitedBody(request, 20_000)).toString("utf8");
  } catch {
    return Response.json({ error: "Arquivo excede o limite" }, { status: 413, headers });
  }
  try {
    const rows = parseManualCsv(csv);
    if (rows.length < 1 || rows.length > 10) {
      return Response.json({ error: "Envie de 1 a 10 oportunidades" }, { status: 400, headers });
    }
    const ids = [...new Set(rows.map((row) => row.source.id))];
    if (ids.length !== 1) {
      return Response.json({ error: "Envie uma fonte por importação" }, { status: 400, headers });
    }
    const result = await queueEditorialImport(ids[0], rows.map(({ candidate }) => ({ url: candidate.sourcePageUrl, title: candidate.title })));
    if (!result) {
      return Response.json({ error: "Audite e ative todas as fontes antes de importar" }, { status: 409, headers });
    }
    return Response.json({ received: rows.length, queued: result.queued, saved: result.queued, blocked: result.blocked, published: 0 }, { headers });
  } catch {
    return Response.json({ error: "Importação não concluída; revise os dados oficiais" }, { status: 400, headers });
  }
}
