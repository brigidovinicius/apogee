// Preserve the original source identity and page key. Only these two permanent
// redirects were verified, never authorize another path, query or subdomain.
const editions = [
  { code: "obmf", title: "Olimpíada Brasileira de Matemática Financeira", area: "matematica" },
  { code: "obli", title: "Olimpíada Brasileira de Língua Inglesa", area: "linguas" },
] as const;

export function seletaEdition(baseUrl: string) {
  return editions.find(({code}) => baseUrl === "https://www.seletaeducacao.com.br/" + code);
}

export function seletaCanonicalRedirect(baseUrl: string, target: string) {
  return Boolean(seletaEdition(baseUrl)) && target === baseUrl + ".html";
}
