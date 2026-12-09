import { opportunityFiltersFromSearchParams, setOpportunityFilterSearchParams } from "./types";

export const radarLocationOptOut = "localizacao";

/** Keep Radar filters, pagination and the location choice when moving between pages. */
export function radarCatalogueQuery(searchParams: URLSearchParams) {
  const params = setOpportunityFilterSearchParams(
    new URLSearchParams(),
    opportunityFiltersFromSearchParams(searchParams),
  );
  if (searchParams.get(radarLocationOptOut) === "off") params.set(radarLocationOptOut, "off");
  const page = Number(searchParams.get("pagina"));
  if (Number.isSafeInteger(page) && page > 1) params.set("pagina", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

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

function radarCardFragment(params: URLSearchParams) {
  const target = radarCardId(params.get("cartao"));
  return target ? "#" + encodeURIComponent(target) : "";
}

export function radarCatalogueReturnPath(path: "/oportunidades" | "/membros/oportunidades", params: URLSearchParams) {
  // The public route needs the card in the query because the server cannot read the fragment.
  const query = path === "/oportunidades" ? radarCatalogueDetailQuery(params) : radarCatalogueQuery(params);
  return path + query + (radarCardFragment(params) || "#mural-title");
}

export function memberRadarPath(searchParams: URLSearchParams) {
  return "/membros/oportunidades" + radarCatalogueQuery(searchParams) + radarCardFragment(searchParams);
}

export function memberRadarLoginHref(searchParams: URLSearchParams) {
  return `/membros/entrar?next=${encodeURIComponent(memberRadarPath(searchParams))}`;
}
