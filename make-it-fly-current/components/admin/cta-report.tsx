import { surfaces } from "@/lib/cta-contract";
import type { buildCtaReport } from "@/lib/admin/cta-report";
import styles from "./behavior-insights.module.css";
import ui from "./cta-report.module.css";

const n = (v: number) => v.toLocaleString("pt-BR");
const rate = (part: number, base: number) => base && part <= base
  ? (part / base).toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 1 }) : "Sem base";

export function CtaReport({ report }: { report: ReturnType<typeof buildCtaReport> }) {
  const { views, acted, daily, zones, buttons, page } = report;
  const max = Math.max(1, ...daily.map(d => d.views));
  const date = (d: string) => d.slice(5).split("-").reverse().join("/");
  return <section id="acoes" className={styles.surface + " " + ui.report} aria-labelledby="cta-heading">
    <div className={styles.heading}><div>
      <h2 id="cta-heading">Onde a leitura termina</h2>
      <p>Veja até onde as pessoas chegaram e quais botões acionaram. Cada leitura conta uma vez por seção e por tipo de botão.</p>
    </div></div>
    <form className={ui.filters} action="/admin/comportamento#acoes" method="get">
      <label>Página<select name="pagina" defaultValue={page}>
        {Object.entries(surfaces).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
      </select></label>
      <label>Período<select name="dias" defaultValue={report.days}><option value="7">7 dias</option><option value="30">30 dias</option></select></label>
      <label>Dispositivo<select name="dispositivo" defaultValue={report.device}>
        <option value="all">Todos</option><option value="mobile">Celular</option><option value="desktop">Desktop</option>
      </select></label>
      <button data-ap-button="primary" type="submit">Ver resultados</button>
    </form>
    {!views ? <p className={styles.note} role="status">Sem leituras registradas com a nova medição nesta seleção.</p> : <>
      <h3 className={ui.title}>{surfaces[page].label}</h3>
      <p className={ui.total}><strong>{n(views)}</strong> leituras em foco · <strong>{n(acted)}</strong> com clique em pelo menos um botão ({rate(acted, views)})</p>
      <div aria-hidden="true" className={ui.chart}>{daily.map(d =>
        <div key={d.day} title={date(d.day) + " · " + n(d.views) + " leituras · " + n(d.acted) + " com clique"}>
          <span style={{height: d.views / max * 100 + "%"}}/><i style={{height: Math.min(d.views,d.acted) / max * 100 + "%"}}/>
        </div>)}</div>
      <div className={ui.axis}><span>{date(daily[0].day)}</span><span>Azul claro · com clique</span><span>Hoje, parcial</span></div>
      <details className={styles.dailyValues}><summary data-ap-disclosure="">Consultar leituras e cliques por dia</summary>
        <div className={styles.tableScroll}><table className={styles.table + " " + ui.data}>
          <thead><tr><th>Dia</th><th>Leituras</th><th>Com clique</th><th>Taxa</th></tr></thead>
          <tbody>{daily.map(d => <tr key={d.day}><th scope="row">{date(d.day)}</th>
            <td data-label="Leituras">{n(d.views)}</td><td data-label="Com clique">{n(d.acted)}</td><td data-label="Taxa">{rate(d.acted,d.views)}</td></tr>)}</tbody>
        </table></div>
      </details>
      <h3 className={ui.title}>Seções percorridas</h3>
      <p className={styles.note}>Uma seção conta após meio segundo visível. A pausa exige 5 segundos seguidos na seção principal, com a aba em foco. A última seção é a que ficou visível antes de sair da página, inclusive ao avançar. “Sem clique” considera a página inteira. Nem toda saída é registrada.</p>
      <div className={styles.tableScroll}><table className={styles.table + " " + ui.data}>
        <thead><tr><th>Seção</th><th>Viram</th><th>Pausaram</th><th>Última seção</th><th>Última sem clique</th></tr></thead>
        <tbody>{zones.map(z => <tr key={z.name}><th scope="row">{z.name}</th>
          <td data-label="Viram">{n(z.views)}</td><td data-label="Pausaram">{n(z.pauses)}</td>
          <td data-label="Última seção">{n(z.last)}</td><td data-label="Última sem clique">{n(z.quiet)}</td></tr>)}</tbody>
      </table></div>
      <h3 className={ui.title}>Botões e links de ação</h3>
      <p className={styles.note}>A taxa divide os cliques pelas exibições do botão. Um clique indica uma ação iniciada. Confirme compras ou inscrições no sistema de origem.</p>
      {buttons.length ? <div className={styles.tableScroll}><table className={styles.table + " " + ui.data}>
        <thead><tr><th>Ação</th><th>Exibições</th><th>Cliques</th><th>Taxa</th></tr></thead>
        <tbody>{buttons.map(b => <tr key={b.name}><th scope="row">{b.name}</th>
          <td data-label="Exibições">{n(b.views)}</td><td data-label="Cliques">{n(b.clicks)}</td><td data-label="Taxa">{rate(b.clicks,b.views)}</td></tr>)}</tbody>
      </table></div> : <p role="status" className={styles.note}>Nenhum botão registrado no período.</p>}
    </>}
  </section>;
}
