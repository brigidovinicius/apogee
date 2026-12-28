import { BLOG_CATEGORIES } from "./shared";

export type BlogQuery = { tema?: string; pagina?: string; origem?: string };

export function blogSelection(query: BlogQuery) {
  const category = BLOG_CATEGORIES.find(item => item.value === query.tema)?.value ?? null;
  const page = typeof query.pagina === "string" && /^(?:[1-9]\d{0,3}|10000)$/.test(query.pagina)
    ? Number(query.pagina) : 1;
  const params = new URLSearchParams();
  if (category) params.set("tema", category);
  if (page > 1) params.set("pagina", String(page));
  const search = params.size ? "?" + params : "";
  params.set("origem", "lista");
  return { category, page, search, articleSearch: "?" + params };
}

export function blogReturn(base: "/blog" | "/membros/blog", query: BlogQuery, slug: string) {
  return query.origem === "lista"
    ? base + blogSelection(query).search + "#artigo-" + encodeURIComponent(slug)
    : base;
}
