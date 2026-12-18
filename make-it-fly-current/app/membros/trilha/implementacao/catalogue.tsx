"use client";

import { ArrowUpRight, Search } from "lucide-react";
import { CopyPrompt, useCourseValue } from "./actions";
import type { Agent } from "./agents";
import { Avatar } from "./simulation";
import styles from "./team.module.css";

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f-]/g, "").toLowerCase().trim();
}

type Area = { name: string; agents: (Agent & { prompt: string })[] };

export function Catalogue({ areas, storageKey, boss }: { areas: Area[]; storageKey: string; boss: string }) {
  const [search, setSearch] = useCourseValue(storageKey + ":search");
  const [area, setArea] = useCourseValue(storageKey + ":area");
  const [selected, select] = useCourseValue(storageKey + ":selected");
  const needle = normalize(search);
  const groups = areas.map((group, index) => ({
    ...group, index,
    agents: group.agents.filter(a => (!area || area === group.name) &&
      normalize([a.name, group.name, a.tools, a.assignment, a.sample].join(" ")).includes(needle)),
  })).filter(group => group.agents.length);
  const count = groups.reduce((n, group) => n + group.agents.length, 0);
  return <>
    <div className={styles.caseActions} data-reading="10" role="group" aria-label="Exemplos da viagem">
      {["Roteiro de viagem", "Check-in", "Despesas e recibos"].map(name => (
        <button type="button" key={name} data-ap-button={selected === name ? "primary" : "secondary"}
          onClick={() => {
            setSearch(name);
            setArea("");
            select(name);
            requestAnimationFrame(() => document.getElementById("catalogo")?.scrollIntoView({ block: "start" }));
          }}>{name}</button>
      ))}
    </div>
    <div className={styles.search} id="catalogo">
      <label><Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Buscar agentes" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar tarefa ou ferramenta" />
      </label>
      <select aria-label="Filtrar por área" value={area} onChange={e => setArea(e.target.value)}>
        <option value="">Todas as áreas</option>
        {areas.map(group => <option key={group.name}>{group.name}</option>)}
      </select>
    </div>
    <div className={styles.actions}>
      <small role="status">{count === 0 ? "Nenhum agente encontrado. Tente outro termo." : count === 1 ? "1 agente" : count + " agentes"}</small>
      {(search || area) && <button type="button" data-ap-button="secondary" onClick={() => { setSearch(""); setArea(""); select(""); }}>Limpar filtros</button>}
    </div>
    {groups.map(group => <section key={group.name} id={"area-" + group.index} data-reading={15 + 12 * group.index}>
      <h3 className={styles.areaTitle}><Avatar index={group.index} />{group.name}</h3>
      {group.index === 5 && <p>O Figma serve para layouts e identidade visual. No Canva, prepare posts e peças. Guarde arquivos e roteiros no Google Drive, organize o calendário no Notion e pesquise tendências no X.</p>}
      {group.agents.map(item => <details key={item.name} open={selected === item.name}>
        <summary onClick={event => {
          event.preventDefault();
          select(selected === item.name ? "" : item.name);
        }}>
          <span>{item.name}<small>{item.assignment.split(". ")[0].replace(/\.$/, "")}.</small></span>
        </summary>
        <div className={styles.prompt}>
          <p>{item.prompt}</p>
          <div className={styles.actions}>
            <CopyPrompt text={item.prompt} />
            <a href={boss} target="_blank" rel="noopener noreferrer" data-ap-button="primary">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        </div>
      </details>)}
    </section>)}
  </>;
}
