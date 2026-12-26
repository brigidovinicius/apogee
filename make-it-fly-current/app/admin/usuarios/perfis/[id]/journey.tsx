import type { JourneyRow } from "@/lib/admin/member-journey";
import { surfaces, actionNames, zoneNames } from "@/lib/cta-contract";
import styles from "../perfis.module.css";

const list = (values: string[], names: Record<string, string>) => values.map(k => names[k]).join(", ");
const time = (s: number) => s < 60 ? s + " s" : Math.floor(s / 60) + " min " + s % 60 + " s";

export function MemberJourney({ rows }: { rows: JourneyRow[] }) {
  const latest = rows[0];
  if (!latest) return <p role="status">Sem leituras autorizadas disponíveis nos últimos 30 dias.</p>;
  const last = latest.path.at(-1);
  return <section className={styles.readings}>
    <h2>Última leitura registrada</h2>
    <p><strong>{surfaces[latest.page].label}{last && last !== "body" && " · " + zoneNames[last]}</strong> em {latest.updated} (Brasília)</p>
    <p>{latest.clicks.length ? "Ações nessa leitura · " + list(latest.clicks, actionNames) : "Nenhum clique registrado nessa leitura."}</p>
    <p>A última seção visível não explica a saída. Confirme compras e inscrições no sistema de origem.</p>
    <p><strong>Antes de entrar em contato, confira se a pessoa autorizou o canal desejado.</strong></p>
    <div className={styles.history}><h3>Histórico dos últimos 30 dias</h3>
      <p>Até 100 leituras pela atividade mais recente. Abra uma leitura para ver os detalhes.</p></div>
    {rows.map((row, i) => <details key={i} open={i === 0}>
      <summary data-ap-disclosure="">{row.started} · {surfaces[row.page].label} · {time(row.seconds)} em foco</summary>
      <dl className={styles.list}>
        <div><dt>Seções em foco, em ordem</dt><dd>{row.path.map(k => zoneNames[k]).join(" → ") || "Sem seção registrada"}</dd></div>
        <div><dt>Pausas de 5 s ou mais</dt><dd>{list(row.pauses,zoneNames) || "Nenhuma registrada"}</dd></div>
        <div><dt>Rolagem máxima</dt><dd>{row.depth}%</dd></div>
        <div><dt>Botões e links acionados</dt><dd>{list(row.clicks,actionNames) || "Nenhum registrado"}</dd></div>
        <div><dt>Visíveis sem clique registrado</dt><dd>{list(row.impressions.filter(k => !row.clicks.includes(k)),actionNames) || "Nenhum registrado"}</dd></div>
      </dl>
    </details>)}
  </section>;
}
