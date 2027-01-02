import { isAdmin } from "@/lib/auth/admin";
import { parseManualCsv } from "@/lib/ingestion/import-csv";
import { saveManualCsv } from "@/lib/ingestion/save-review-item";
import { readLimitedBody } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Não autorizado" }, { status: 401 });
  let body: string;
  try { body = (await readLimitedBody(request, 1_000_000)).toString("utf8"); }
  catch { return Response.json({ error: "CSV inválido ou excede o limite" }, { status: 413 }); }
  try {
    const rows = parseManualCsv(body);
    if (!process.env.DATABASE_EDITOR_URL) {
      return Response.json({ error: "Importação indisponível" }, { status: 503 });
    }
    return Response.json(await saveManualCsv(rows));
  } catch {
    return Response.json({ error: "Não foi possível importar o CSV" }, { status: 400 });
  }
}
