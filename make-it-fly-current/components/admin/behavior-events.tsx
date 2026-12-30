import Link from "next/link";
import type { BehaviorReport } from "@/lib/admin/behavior-report";
import { devices, events, pages, reportQuery, targetLabel, type Selection } from "@/lib/admin/behavior-scope";
import type { BehaviorSummaryRow } from "@/lib/admin/behavior-insights";
import { adminStyles } from "./admin-ui";
import ui from "./behavior-report.module.css";

const format = (n: number) => n.toLocaleString("pt-BR");
const url = (filter: Selection) => "/admin/comportamento?" + reportQuery(filter) + "#eventos";

export function EventRows({ rows }: { rows: BehaviorSummaryRow[] }) {
  return <div tabIndex={0} className={ui.scroll} role="region" aria-label="Contagens por página, evento e dispositivo">
    <table>
      <thead><tr>{["Página", "Evento", "Ação ou marco", "Dispositivo", "Contagem"].map(label =>
        <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(row =>
        <tr key={[row.page, row.event, row.target, row.device].join(":")}>
          <th scope="row">{pages[row.page] ?? row.page}</th>
          <td>{events[row.event] ?? row.event}</td><td>{targetLabel(row)}</td>
          <td>{devices[row.device]}</td><td>{format(Number(row.total))}</td>
        </tr>)}</tbody>
    </table>
  </div>;
}

export function BehaviorEvents({ report }: { report: BehaviorReport }) {
  const { filter, table } = report;
  const { matches, visible, block, blocks, offset } = table;
  const global = { ...filter, bloco: 1, busca: "", evento: "all" };
  return <section id="eventos" className={adminStyles.surface + " " + ui.block} aria-labelledby="event-heading">
    <h2 id="event-heading">Contagens por categoria</h2>
    <p className={ui.hint}>A busca filtra a tabela e o CSV. Os indicadores acima mantêm a seleção geral. O arquivo inclui todas as páginas de resultados da busca.</p>
    <form action="/admin/comportamento#eventos" method="get" className={ui.filters}>
      {[...new URLSearchParams(reportQuery(global))].map(([name, value]) =>
        <input type="hidden" key={name} name={name} value={value} />)}
      <label>Buscar na tabela
        <input type="search" name="busca" placeholder="Ex. salvar, oferta, tempo…" maxLength={80}
          autoComplete="off" defaultValue={filter.busca} />
      </label>
      <label>Evento
        <select name="evento" defaultValue={filter.evento}>
          <option value="all">Todos os eventos</option>
          {Object.entries(events).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select>
      </label>
      <button type="submit" data-ap-button="primary">Buscar</button>
      <Link href={url(global)} data-ap-button="secondary">Limpar busca</Link>
    </form>
    {matches.length ? <>
      <div className={ui.line}>
        <p role="status">{matches.length === 1 ? "1 combinação" : format(offset + 1) + " a " + format(offset + visible.length) + " de " + format(matches.length) + " combinações"}</p>
        <a data-ap-button="secondary" download href={"/api/admin/comportamento/exportar?" + reportQuery({ ...filter, bloco: 1 })}>Exportar CSV</a>
      </div>
      <EventRows rows={visible} />
      {blocks > 1 && <nav className={ui.line} aria-label="Paginação das contagens">
        {block > 1 && <Link data-ap-button="secondary" href={url({ ...filter, bloco: block - 1 })}>Anterior</Link>}
        <span>Página {block} de {blocks}</span>
        {block < blocks && <Link data-ap-button="secondary" href={url({ ...filter, bloco: block + 1 })}>Próxima</Link>}
        {block < blocks - 1 && <Link data-ap-button="secondary" href={url({ ...filter, bloco: blocks })}>Última página</Link>}
      </nav>}
    </> : <p role="status">Nenhuma combinação encontrada. Confira a busca e o período.</p>}
  </section>;
}
