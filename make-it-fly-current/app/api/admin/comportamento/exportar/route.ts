import { getBehaviorOverview } from "@/lib/admin/behavior";
import { devices, events, pages, targetLabel, type BehaviorParams } from "@/lib/admin/behavior-scope";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
function cell(value: string) {
  // Keep spreadsheets from treating a label as a formula, even on historical rows.
  const text = /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const params: BehaviorParams = {};
  for (const key of ["pagina", "dias", "inicio", "fim", "dispositivo", "evento", "busca"]) {
    const values = query.getAll(key);
    params[key] = values.length > 1 ? values : values[0];
  }
  const report = await getBehaviorOverview(params);
  if (report.state !== "ready") {
    return new Response("Não foi possível exportar este recorte.", {
      status: report.state === "invalid" ? 400 : 503, headers,
    });
  }
  const { range, table } = report;
  const rows = [
    ["Início", "Fim", "Último dia", "Código da página", "Página", "Código do evento", "Evento", "Alvo", "Ação ou marco", "Dispositivo", "Contagem"],
    ...table.matches.map(row => [range.start, range.end, range.partial ? "Parcial" : "Completo",
      row.page, pages[row.page] ?? row.page, row.event, events[row.event] ?? row.event,
      row.target, targetLabel(row), devices[row.device] ?? row.device, row.total]),
  ];
  return new Response("\uFEFF" + rows.map(row => row.map(cell).join(";")).join("\r\n") + "\r\n", {
    headers: {
      ...headers, "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="apogee-comportamento-' + range.start + '-' + range.end + '.csv"',
    },
  });
}
