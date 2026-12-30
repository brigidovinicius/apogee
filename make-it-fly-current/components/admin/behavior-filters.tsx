"use client";

import { useState } from "react";
import { devices, pages, periods, type Selection } from "@/lib/admin/behavior-scope";
import { shiftBehaviorDay } from "@/lib/admin/behavior-insights";
import ui from "./behavior-report.module.css";

export function BehaviorFilters({ selection, today, pilot }: { selection: Selection; today: string; pilot?: Record<string,string> }) {
  const [period, setPeriod] = useState(selection.dias);
  const dates = period === "intervalo";
  const limits = { min: shiftBehaviorDay(today, -89), max: shiftBehaviorDay(today, -1) };
  return <form className={ui.filters} action="/admin/comportamento#acoes" method="get">
    {pilot && <input type="hidden" name="versao" value="2" />}
    <label>{pilot ? "Página do piloto" : "Página ou grupo"}
      <select name="pagina" defaultValue={selection.pagina}>
        <option value="all">{pilot ? "Todas as páginas do piloto" : "Todas as páginas"}</option>
        {Object.entries(pilot ?? pages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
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
