"use client";

import Link from "next/link";
import { useState } from "react";
import inventory from "@/contracts/behavior-inventory.json";
import { groups, pages, reportQuery, type Selection } from "@/lib/admin/behavior-scope";
import ui from "./behavior-report.module.css";

const routes = Object.entries(inventory);
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function BehaviorCoverage({ filter }: { filter: Selection }) {
  const [text, setText] = useState("");
  const query = normalize(text.trim());
  const entries = routes.filter(([key, row]) => {
    if (filter.pagina !== "all" && filter.pagina !== row.legacy) return false;
    return normalize([key, row.app, row.path, row.legacy, row.legacy && pages[row.legacy], row.mode].join(" ")).includes(query);
  });
  return <details>
    <summary data-ap-disclosure="">Conferir cobertura por endereço</summary>
    <p className={ui.hint}>Inventário de modelos, atalhos e documentos. O modo previsto é uma proposta. Os links abrem o grupo disponível e mantêm o período e o dispositivo. Um endereço sem grupo não corresponde a zero acessos.</p>
    <div className={ui.filters}>
      <label>Localizar modelo ou chave
        <input type="search" name="modelo" placeholder="Ex. /membros, Radar, P020…" autoComplete="off"
          value={text} onChange={e => setText(e.target.value)} />
      </label>
      <span role="status">{entries.length} de {routes.length} fichas</span>
    </div>
    {entries.length ? <div tabIndex={0} className={ui.scroll} role="region" aria-label="Inventário de cobertura">
      <table>
        <thead><tr><th scope="col">Modelo</th><th scope="col">Categoria atual</th><th scope="col">Modo previsto</th></tr></thead>
        <tbody>{entries.map(([key, row]) =>
          <tr key={key}>
            <th scope="row"><small>{row.app} · {key}</small>{row.path}</th>
            <td>{row.legacy ? <>
              <Link prefetch={false} href={"/admin/comportamento?" + reportQuery({
                ...filter, pagina: row.legacy, bloco: 1, evento: "all", busca: "",
              }) + "#acoes"}>{pages[row.legacy]}</Link>
              {row.mode === "atalho" ? <small>Histórico do atalho</small> : groups[row.legacy] && <small>Compartilhada</small>}
            </> : row.mode === "atalho" ? "Consultar destino" : "Fora do painel"}</td>
            <td>{row.mode} · etapa {row.stage}</td>
          </tr>)}</tbody>
      </table>
    </div> : <p>Nenhum modelo encontrado. Limpe a busca ou volte a todas as páginas.</p>}
  </details>;
}
