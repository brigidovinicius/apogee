"use client";

import { useState } from "react";
import { GROK_CTA, GROK_MODULES, GROK_QUESTIONS, GROK_ZONES } from "@/lib/behavior-contract";
import { fraction, grokLabels, type GrokDevice, type GrokReport } from "@/lib/admin/grok-insights";
import shared from "./behavior-insights.module.css";
import styles from "./grok-insights.module.css";

const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const devices = { all: "Todos", mobile: "Celular", desktop: "Computador" };
const display = (rate: number | null) => rate === null ? "-" : percent.format(rate);

function HeatCell({ count, base }: { count: number; base: number }) {
  const rate = fraction(count, base);
  return <td title={number.format(count) + " de " + number.format(base)}>
    <span className={styles.tint} aria-hidden="true" style={{ opacity: Math.sqrt(rate ?? 0) * 0.34 }} />
    <span>{display(rate)}</span>
  </td>;
}

export function GrokInsights({ periods }: { periods: GrokReport }) {
  const [device, setDevice] = useState<GrokDevice>("all");
  const [days, setDays] = useState<7 | 30>(30);
  const data = periods[days][device];
  const views = data["page_view/view"] ?? 0;
  const clicks = (target: string) => data["grok_click/" + target] ?? 0;
  const seen = (target: string) => data["grok_view/" + target] ?? 0;
  const positions = GROK_CTA.filter(key => key === "buy_card" || seen(key) || clicks(key));
  const ranked = (keys: readonly string[]) => <ul className={styles.ranking}>
    {[...keys].sort((a,b) => clicks(b) - clicks(a)).map(key => <li key={key}>
      <span>{grokLabels[key]}</span><strong>{number.format(clicks(key))}</strong>
    </li>)}
  </ul>;
  return <section className={shared.insights} id="grok-bot" aria-labelledby="grok-title">
    <div className={shared.surface}>
      <div className={shared.heading}>
        <div><h2 id="grok-title">Treinamento Grok Bot</h2>
          <p>Somente a página de vendas do Grok Bot. O dia de hoje inclui dados até o momento da consulta.</p>
        </div>
      </div>
      <div className={styles.filters}>
        <div className={shared.metricTabs} role="group" aria-label="Dispositivo">
          {(Object.keys(devices) as GrokDevice[]).map(key => <button data-ap-chip="" key={key} type="button"
            aria-pressed={key === device} onClick={() => setDevice(key)}>{devices[key]}</button>)}
        </div>
        <div className={shared.metricTabs} role="group" aria-label="Período da oferta">
          {([7, 30] as const).map(n => <button data-ap-chip="" key={n} type="button"
            aria-pressed={n === days} onClick={() => setDays(n)}>{n} dias</button>)}
        </div>
      </div>
      {!views ? <p className={styles.empty} role="status">Ainda não há visualizações medidas para este dispositivo e período.</p> : <>
        <dl className={styles.totals} aria-live="polite" aria-atomic="true">
          <div><dt>Visualizações</dt><dd>{number.format(views)}</dd></div>
          <div><dt>Viram o card de preço</dt><dd>{display(fraction(seen("offer"), views))}</dd></div>
          <div><dt>Clicaram para comprar</dt><dd>{display(fraction(clicks("buy_any"), views))}</dd></div>
        </dl>
        <p className={shared.note}>{number.format(clicks("buy_any"))} de {number.format(views)} visualizações tiveram clique para a Stripe.
          {" "}Cada botão conta no máximo uma vez por visualização. Confira as compras concluídas na Stripe.</p>
        {seen("unavailable") > 0 && <p role="status" className={styles.warning}>A compra ficou indisponível em {number.format(seen("unavailable"))} visualizações.</p>}
        <div className={styles.grid}>
          <div>
            <h3>Mapa de atenção</h3>
            <p className={shared.note}>Quanto mais intensa a cor, maior a parcela de visualizações que chegou à seção ou clicou nela.</p>
            <table className={styles.map} aria-label="Mapa de atenção por seção">
              <thead><tr><th scope="col">Seção</th><th scope="col">Alcance</th><th scope="col">Ações</th><th scope="col">Fora</th></tr></thead>
              <tbody>{GROK_ZONES.map(key => <tr key={key}>
                <th scope="row">{grokLabels[key]}</th>
                <HeatCell count={seen(key)} base={views} />
                <HeatCell count={clicks(key)} base={views} />
                <HeatCell count={data["grok_static/" + key] ?? 0} base={views} />
              </tr>)}</tbody>
            </table>
            <p className={shared.note}>“Ações” indica uso de links, botões ou listas. “Fora” indica toques em áreas sem ação. Verifique se algum elemento parece clicável.</p>
          </div>
          <div>
            <h3>Botão de compra</h3>
            <p className={shared.note}>O botão fica no card de preço, no fim da página.
              {positions.length > 1 && " Topo e abertura aparecem apenas no histórico da versão anterior."}</p>
            <table className={styles.map} aria-label="Desempenho dos botões de compra">
              <thead><tr><th scope="col">Posição</th><th scope="col">Exibições</th><th scope="col">Cliques</th><th scope="col">Taxa</th></tr></thead>
              <tbody>{positions.map(key => <tr key={key}>
                <th scope="row">{grokLabels[key]}</th><td>{number.format(seen(key))}</td>
                <td>{number.format(clicks(key))}</td><HeatCell count={clicks(key)} base={seen(key)} />
              </tr>)}</tbody>
            </table>
            <h3>Rolagem e tempo na página</h3>
            <div className={styles.bands}>
              {(["scroll_depth", "engaged_time"] as const).map(event => <div key={event}>
                <h4>{event === "scroll_depth" ? "Rolagem" : "Tempo em foco"}</h4>
                {(event === "scroll_depth" ? ["25","50","75","100"] : ["15s","30s","60s"]).map(key => {
                  const rate = fraction(data[event + "/" + key] ?? 0, views);
                  return <div key={key}><span>{key}{event === "scroll_depth" && "%"}</span>
                    <span className={styles.track} aria-hidden="true"><i style={{ width: (rate ?? 0) * 100 + "%" }} /></span>
                    <span>{display(rate)}</span></div>;
                })}
              </div>)}
            </div>
          </div>
        </div>
        <details className={styles.details}>
          <summary data-ap-disclosure="">Módulos, dúvidas e acesso de assinantes</summary>
          <div className={styles.grid}>
            <div><h3>Aberturas por módulo</h3>{ranked(GROK_MODULES)}
              <h3>Link para quem já assina</h3>{ranked(["subscriber"])}</div>
            <div><h3>Dúvidas abertas</h3>{ranked(GROK_QUESTIONS)}</div>
          </div>
        </details>
        <p className={shared.note}>Contagens agregadas após permissão. Medimos o alcance quando pelo menos metade da referência da seção aparece na tela. No card, usamos o próprio preço.
          {" "}O traço indica falta de base ou mais ocorrências que exibições no período.</p>
      </>}
    </div>
  </section>;
}
