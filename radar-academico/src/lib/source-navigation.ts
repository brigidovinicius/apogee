export type SourceFilters = { q?: string; situacao?: string };

export function sourceNavigation(input: SourceFilters) {
  const query = typeof input.q === "string" ? input.q.trim().slice(0, 100) : "";
  const status = typeof input.situacao === "string" && ["verified", "pending", "rejected"].includes(input.situacao)
    ? input.situacao : "";
  const filters = new URLSearchParams();
  if (query) filters.set("q", query);
  if (status) filters.set("situacao", status);
  const search = filters.size ? "?" + filters : "";
  const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const terms = normalize(query).split(/\s+/);
  return {
    query, status, search,
    matches(source: { name: string; institution_name: string; state_code: string | null; verification_status: string }) {
      const text = normalize([source.name, source.institution_name, source.state_code].join(" "));
      return (!status || source.verification_status === status) && terms.every(term => text.includes(term));
    },
  };
}
