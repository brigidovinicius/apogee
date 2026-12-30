"use client";

import { useState } from "react";
import { devices, pages, periods, type Selection } from "@/lib/admin/behavior-scope";
import { shiftBehaviorDay } from "@/lib/admin/behavior-insights";
import ui from "./behavior-report.module.css";

export function BehaviorFilters({ selection, today, pilot, content, models }: {
  selection: Selection; today: string; models?:Record<string,string>; pilot?: Record<string,string>;
  content?: {labels:Record<string,string>;item:string;searchable:boolean};
}) {
  const [period, setPeriod] = useState(selection.dias);
  const dates = period === "intervalo";
  const limits = { min: shiftBehaviorDay(today, -89), max: shiftBehaviorDay(today, -1) };
  return <form className={ui.filters} action={models ? "/admin/comportamento#jornada" : content?.item ? "/admin/comportamento#post" : "/admin/comportamento#acoes"} method="get">
    {models && <input type="hidden" name="versao" value="4" />}
    {content && <input type="hidden" name="versao" value="3" />}
    {content?.item && <>
      <input type="hidden" name="item" value={content.item} />
      {selection.bloco>1 && <input type="hidden" name="bloco" value={selection.bloco} />}
      {selection.busca && <input type="hidden" name="busca" value={selection.busca} />}
    </>}
    {pilot && <input type="hidden" name="versao" value="2" />}
    {content?.item ? <input type="hidden" name="pagina" value={selection.pagina} /> : <label>{models ? "Página" : content ? "Onde foi lido" : pilot ? "Página do piloto" : "Página ou grupo"}
      <select name="pagina" defaultValue={selection.pagina}>
        <option value="all">{models ? "Todas as páginas desta etapa" : content ? "Público e membros" : pilot ? "Todas as páginas do piloto" : "Todas as páginas"}</option>
        {Object.entries(models ?? content?.labels ?? pilot ?? pages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>}
    {content?.searchable && <label>Buscar título ou código
      <input type="search" name="busca" maxLength={80} defaultValue={selection.busca} placeholder="Título ou código K" />
    </label>}
    <label>Período
      <select name="dias" value={period} onChange={e => setPeriod(e.target.value)}>
        {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <label>Dispositivo
      <select name="dispositivo" defaultValue={selection.dispositivo}>
        {Object.entries(devices).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {dates && <>
      <label>Início<input type="date" name="inicio" {...limits} required defaultValue={selection.inicio || shiftBehaviorDay(today, -30)} /></label>
      <label>Fim<input type="date" name="fim" {...limits} required defaultValue={selection.fim || limits.max} /></label>
    </>}
    <button type="submit" data-ap-button="primary">Ver resultados</button>
  </form>;
}
