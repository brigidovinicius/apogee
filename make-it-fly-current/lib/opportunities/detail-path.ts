import { calendarReturnPath } from './calendar-navigation';
import { radarCatalogueQuery } from './navigation';
import { RADAR_FOR_YOU } from './radar-preferences';

export const radarCardPrefix = "radar-card-";

export function radarCardId(entryId: string | null) {
  if (!entryId || !/^(?:opportunity|admission):[^\p{Cc}\p{Cs}]{1,240}$/u.test(entryId)) return;
  return radarCardPrefix + encodeURIComponent(entryId);
}

export function radarCatalogueDetailQuery(params: URLSearchParams) {
  const query = new URLSearchParams(radarCatalogueQuery(params));
  const entryId = params.get("cartao");
  if (entryId && radarCardId(entryId)) query.set("cartao", entryId);
  return query.size ? "?" + query : "";
}

export function radarCatalogueReturnPath(path: "/oportunidades" | "/membros/oportunidades", params: URLSearchParams) {
  const target = radarCardId(params.get("cartao")) ?? "mural-title";
  return path + radarCatalogueQuery(params) + "#" + encodeURIComponent(target);
}

export function radarDetailQuery(params: URLSearchParams) {
  return params.get("origem") === "para-voce" ? "?origem=para-voce" : radarCatalogueDetailQuery(params);
}

export function opportunityDetailPath(id: string, params = new URLSearchParams()) {
  return `/membros/oportunidades/${encodeURIComponent(id)}${radarDetailQuery(params)}`;
}

// Calendar/card actions can return to their canonical internal context after purchase.
export function radarDetailReturnPath(value: unknown) {
  if (value === RADAR_FOR_YOU) return RADAR_FOR_YOU;
  if (typeof value === "string" && /^\/membros\/meu-calendario\/salvar\/radar-[A-Za-z0-9_-]{1,194}(?:\?|$)/.test(value)) return calendarReturnPath(value);
  if(typeof value==='string'&&/^\/membros\/(?:colecoes(?:\/[0-9a-f-]{36}|\/acompanhadas|\/seguir\/[a-f0-9]{48})?|meu-calendario|oportunidades)(?:\?|$)/.test(value))return calendarReturnPath(value);
  const detail = typeof value === "string" && value.length <= 4096
    ? /^\/membros\/oportunidades\/([A-Za-z0-9_-]{1,200})(?:\?([^#]*))?$/.exec(value)
    : null;
  if (detail) {
    const params = new URLSearchParams(detail[2]);
    if (!detail[2] || radarDetailQuery(params)) return opportunityDetailPath(detail[1], params);
  }
  return "/membros/oportunidades";
}
