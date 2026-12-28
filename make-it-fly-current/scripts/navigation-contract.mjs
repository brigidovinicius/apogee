import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const base = dirname(dirname(fileURLToPath(import.meta.url)));
const read = file => readFileSync(join(base, file), "utf8");
function* files(dir) {
  if (!existsSync(join(base, dir))) return;
  for (const item of readdirSync(join(base, dir), { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) yield* files(path);
    else if (/\.[jt]sx?$/.test(item.name)) yield path;
  }
}

export function matches(path, templates) {
  const parts = path.split("/");
  return templates.some(template => {
    const pattern = template.split("/");
    const last = pattern.at(-1);
    const spread = /^\[\.\.\.\w+\]$/.test(last);
    const optional = /^\[\[\.\.\.\w+\]\]$/.test(last);
    if (spread || optional) {
      pattern.pop();
      if (parts.length < pattern.length + Number(spread) || parts.slice(pattern.length).some(p => !p)) return false;
    } else if (parts.length !== pattern.length) return false;
    return pattern.every((value, i) =>
      /^\[\w+\]$/.test(value) ? Boolean(parts[i]) : value === parts[i]);
  });
}

export function audit(service, policies = JSON.parse(read("contracts/navigation.json"))) {
  if (!["web", "radar"].includes(service)) throw Error("Informe web ou radar");
  const radar = service === "radar";
  const app = radar ? "src/app" : "app";
  const errors = [];
  const check = (ok, reason) => { if (!ok) errors.push(reason); };
  const pages = new Map();
  const endpoints = new Set();
  const links = [];
  for (const file of [...files(app), ...files(radar ? "src/components" : "components")]) {
    const code = read(file);
    if (file.startsWith(app + "/")) {
      const parts = relative(app, dirname(file)).split("/");
      if (parts.some(p => p.startsWith("_"))) continue;
      const path = "/" + parts.filter(p => !/^\(.*\)$/.test(p)).join("/");
      if (/\/page\.[jt]sx?$/.test(file)) {
        check(!pages.has(path), "Página duplicada " + path);
        pages.set(path, code);
      }
      if (/\/route\.[jt]s$/.test(file)) endpoints.add(path);
    }
    if (!code.includes("href")) continue;
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest);
    function visit(node) {
      if (ts.isJsxAttribute(node) && node.name.text === "href" && node.initializer) {
        const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
        if (value && ts.isStringLiteralLike(value)) links.push([file, value.text]);
      }
      if (ts.isPropertyAssignment(node) && node.name.getText(source) === "href" &&
          ts.isStringLiteralLike(node.initializer)) links.push([file, node.initializer.text]);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  const paths = [...pages.keys()];
  const root = read(app + "/layout.tsx");
  check(root.includes(radar ? 'href="#experiencia"' : "<SkipLink") && root.includes("{children}"), "Falta atalho global de teclado");
  if (!radar) {
    check(read("app/membros/layout.tsx").includes("<SiteHeader") &&
      read("app/membros/layout.tsx").includes('id="experiencia"'), "Layout de membros");
    check(read("app/admin/layout.tsx").includes("<AdminShell") &&
      read("components/admin/admin-shell.tsx").includes('id="experiencia"'), "Layout administrativo");
    check(read("components/site/skip-link.tsx").includes('href="#experiencia"'), "Destino do atalho");
    check(read("components/site/site-header.tsx").includes('"/comunidade#planos"'), "Destino de planos");
    for (const route of ["/beneficios", "/competicoes"]) check(read("app/sitemap.ts").includes(route), "Mapa sem " + route);
  }
  for (const [path, code] of pages) {
    const entry = policies[path];
    if (!entry) { errors.push("Classifique a nova página em contracts/navigation.json: " + path); continue; }
    if (entry.area === "atalho") {
      const rules = !radar && path.startsWith("/makeitfly") ? read("next.config.ts") : code;
      check(Boolean(entry.to) && rules.includes(entry.to) && /redirect/i.test(rules) &&
        (radar ? /^https:\/\/apogee\.community\/(?:membros\/)?oportunidades$/.test(entry.to) :
          matches(entry.to, paths) && entry.to !== path), "Redirecionamento divergente " + path);
      continue;
    }
    const area = radar ? (path === "/admin/login" ? "login" : "painel") :
      /^\/membros(?:\/|$)/.test(path) ? "membros" :
      /^\/admin(?:\/|$)/.test(path) || path === "/gerenciar-galeria" ? "admin" :
      path.startsWith("/previa/") ? "previa" : "site";
    check(entry.area === area, "Área incorreta " + path);
    check(pages.has(entry.back) && !entry.back.includes("[") && (entry.back !== path || path === "/"),
      "Retorno inválido " + path);
    if (radar) {
      check(code.includes('id="experiencia"') && code.includes("tabIndex={-1}"), "Falta foco " + path);
      if (area === "painel") check(code.includes("<AdminNav") && code.includes("await requireAdmin("), "Acesso ou menu ausente " + path);
    } else if (area === "site") {
      check(/<(?:SiteHeader|EditorialPageShell|EditorialHome|CommunitySalesPage|EventLivePage|EventRecordingPage|GalleryExperience|ApogeeHome|StoreExperience|ProductSalesPage)\b|return Blog(?:Index|Article)\(|<main\b[^>]*>[\s\S]*<Link\b/.test(code),
        "Use a navegação do site ou forneça uma saída acessível " + path);
    }
  }
  for (const key of Object.keys(policies)) check(pages.has(key), "URL removida ou renomeada " + key);
  for (const [file, href] of links) {
    if (!href.startsWith("/")) continue;
    const path = href.split(/[?#]/, 1)[0];
    if (path.startsWith("/api/") || (/\.\w+$/.test(path) && existsSync(join(base, "public", path)))) continue;
    check(matches(path, paths) || matches(path, [...endpoints]) ||
      (!radar && ["/radar", "/participar"].includes(path)), file + ": destino não reconhecido " + path);
  }
  return { errors, routes: paths.length, links: links.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = audit(process.argv[2]);
  if (report.errors.length) { console.error(report.errors.join("\n")); process.exitCode = 1; }
  else console.log("Navegação verificada em %d páginas e %d destinos literais.", report.routes, report.links);
}
