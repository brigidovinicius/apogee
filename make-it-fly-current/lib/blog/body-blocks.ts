// Lógica pura do corpo do artigo: títulos "##"/"###" e links [texto](url).
// Sem HTML cru: o componente só monta elementos React com o resultado.
import { trustedArticleReference } from "./article-links.mjs";

export type BodyBlock = { kind: "h2" | "h3" | "p"; text: string };
// href: link a renderizar. literal: marcação recusada, que fica como texto e não vira link.
export type InlinePart = { text: string; href?: string; external?: boolean; literal?: boolean };

const INTERNAL_HOSTS = new Set(["apogee.community", "www.apogee.community"]);
const INLINE_LINK = /\[([^\[\]]+)\]\(([^()\s]+)\)/g;
const SAFE_URL = /^[\x21-\x5b\x5d-\x7e]+$/;

/** "##"/"###" só valem em bloco de uma única linha, no início do bloco. */
export function parseBodyBlock(block: string): BodyBlock {
  const heading = /^(#{2,3}) +(\S[^\r\n]*)$/.exec(block.trim());
  if (!heading) return { kind: "p", text: block };
  return { kind: heading[1].length === 2 ? "h2" : "h3", text: heading[2].trim() };
}

/**
 * Interno: caminho que começa com "/" (não "//") ou https no host exato da Apogee.
 * Externo: só se trustedArticleReference (catálogo de fontes) aceitar. O resto é recusado.
 * A URL é lida do texto original: interfaceText não pode alterá-la.
 */
export function classifyLink(url: string): { href: string; external: boolean } | null {
  if (!SAFE_URL.test(url)) return null;
  if (url.startsWith("/")) return url.startsWith("//") ? null : { href: url, external: false };
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password && !parsed.port && INTERNAL_HOSTS.has(parsed.hostname)) {
      return { href: url, external: false };
    }
  } catch {
    return null;
  }
  const trusted = trustedArticleReference(url);
  return trusted ? { href: trusted, external: true } : null;
}

/** Divide o texto em partes. Marcação recusada continua como texto literal, na forma original. */
export function inlineParts(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let from = 0;
  for (const match of text.matchAll(INLINE_LINK)) {
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    const link = /[\p{L}\p{N}]/u.test(match[1]) ? classifyLink(match[2]) : null;
    parts.push(link ? { text: match[1], href: link.href, external: link.external } : { text: match[0], literal: true });
    from = match.index + match[0].length;
  }
  if (from < text.length || !parts.length) parts.push({ text: text.slice(from) });
  return parts;
}
