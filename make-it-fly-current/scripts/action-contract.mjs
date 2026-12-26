import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import postcss from "postcss";

const web = fileURLToPath(new URL("../", import.meta.url));
const archived = new Set(["components/ui/hyperdrive-hero.tsx", "components/ui/landing-page.tsx",
  "components/ui/button.tsx", "components/published/make-it-fly-v2.tsx"]);
const controls = {
  "components/home/creation/creation-scene.tsx": ["star"],
  "components/eventos/fotos-do-evento.tsx": ["thumbnail"],
  "components/community/community-photos.tsx": ["thumbnail"],
  "components/products/bot-demo.tsx": ["avatar", "preview-card"],
  "components/ui/card-7.tsx": ["card-overlay"],
  "components/ui/file-upload-card.tsx": ["dropzone"],
  "app/loja/store-experience.tsx": ["photo", "thumbnail"],
  "app/membros/trilha/implementacao/simulation.tsx": ["avatar"],
  "app/admin/eventos/fotos/reference-editor.tsx": ["photo-mark"],
};
const variants = ["primary", "secondary", "checkout", "destructive"];
const components = new Set(["ActionButton", "IconButton", "ActionLink", "FilterChip", "ActionSummary"]);
const utility = /(?:^|["'\s:\x60])!?(?:bg-|text-|border(?:-|\b)|rounded|font-|shadow|p[xytrblse]?-|h-|min-h-|gap-|leading-|tracking-|outline-|opacity-)/;
const visual = /^(?:background|border|color$|box-shadow|filter$|font|letter-spacing|line-height|padding|gap|opacity|outline|text-transform|(?:min-|max-)?(?:height|block-size)$)/;

function values(node) {
  if (!node) return [];
  if (ts.isJsxExpression(node)) return values(node.expression);
  if (ts.isParenthesizedExpression(node)) return values(node.expression);
  if (ts.isConditionalExpression(node)) return [...values(node.whenTrue), ...values(node.whenFalse)];
  return [ts.isStringLiteralLike(node) ? node.text : null];
}

export function inspectMarkup(file, source) {
  if (archived.has(file)) return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const errors = [];
  const special = new Set(controls[file]);
  const base = file === "components/ui/actions.tsx";
  const report = (node, message) => errors.push(file + ":" + (tree.getLineAndCharacterOfPosition(node.getStart()).line + 1) + " " + message);
  function check(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const path = ts.isCallExpression(node) ? node.arguments[0] : node.moduleSpecifier;
      if (!path || !ts.isStringLiteral(path)) return;
      const name = path.text.startsWith(".") ? relative(web, resolve(web, dirname(file), path.text)) : path.text.replace(/^@\//, "");
      if (/^components\/(?:ui\/(?:button|button-witn-icon|arrow-fill-button|landing-page|hyperdrive-hero)|landing\/scroll-landing|published\/.*)(?:\.tsx)?$/.test(name)
        && !(file === "components/landing/scroll-landing.tsx" && name === "components/ui/landing-page")
        && !(file === "components/ui/arrow-fill-button-demo.tsx" && name === "components/ui/arrow-fill-button")) report(node, "Componente histórico. Use ui/actions.");
      return;
    }
    if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return;
    const tag = node.tagName.getText(tree);
    const attrs = new Map(node.attributes.properties.filter(ts.isJsxAttribute).map(a => [a.name.getText(tree), a.initializer]));
    const has = key => attrs.has(key);
    const raw = key => attrs.get(key)?.getText(tree) ?? "";
    const allowed = (key, options) => {
      const list = values(attrs.get(key));
      return list.length && list.every(value => options.includes(value));
    };
    const warn = message => report(node, "<" + tag + "> " + message);
    if (base) return;
    if (has("data-ap-icon-only") && !has("data-ap-button") && tag !== "IconButton") warn("Ícone sem papel de ação.");
    if (tag === "span" && has("data-ap-button")) {
      const owner = ts.findAncestor(node, p => ts.isJsxElement(p)
        && ["a", "Link", "button"].includes(p.openingElement.tagName.getText()));
      if (!owner) warn("Uma legenda de ação deve pertencer a um único link ou botão.");
    }
    if (allowed("role", ["button"]) || tag === "input" && allowed("type", ["submit", "image", "button", "reset"])) warn("Use um botão nativo ou ActionButton.");
    if (has("data-ap-size") && !allowed("data-ap-size", ["large"])) warn("Tamanho fora do padrão.");
    const roles = ["data-ap-button", "data-ap-chip", "data-ap-disclosure", "data-ap-control", "data-star"].filter(has);
    const wrapper = components.has(tag);
    const link = ["a", "Link", "ActionLink"].includes(tag);
    const action = roles.length || wrapper || tag === "button" || tag === "summary";
    if (!action) {
      if (link && (/(?:^|\.|\s|["'])(?:\w*Button|\w*Cta|button|primary|secondary|cta|btn)\b/.test(raw("className")) ||
          /\bbg-/.test(raw("className")) || /background|borderRadius/.test(raw("style")))) warn("Link de ação sem variante.");
      return;
    }
    if (roles.length !== (wrapper ? 0 : 1)) warn("Informe exatamente um tipo global.");
    if (tag === "button" && !allowed("type", ["button", "submit", "reset"])) warn("Declare type.");
    if (has("data-ap-button") && !["a", "button", "Link", "summary", "span"].includes(tag)) warn("Use um elemento semântico.");
    if (has("data-ap-chip") && !link && tag !== "button") warn("Filtro exige botão ou link.");
    if (has("data-ap-disclosure") && tag !== "summary") warn("Expansor exige summary.");
    if (has("data-ap-control") || has("data-star")) {
      if (tag !== "button" || !special.delete(has("data-star") ? "star" : values(attrs.get("data-ap-control"))[0])) warn("Controle especial sem revisão.");
      return;
    }
    if (has("data-ap-chip") && !has(tag === "button" ? "aria-pressed" : "aria-current")) warn("Filtro sem estado acessível.");
    if (has("data-ap-button") || ["ActionButton", "ActionLink"].includes(tag) || tag === "IconButton" && has("variant")) {
      const key = wrapper ? "variant" : "data-ap-button";
      const options = variants.filter(v => !(link && v === "destructive") && !(tag === "IconButton" && v === "checkout"));
      if (!allowed(key, options) && !(file === "components/members/auth-forms.tsx" && link && raw(key) === '{survey ? undefined : "secondary"}')) warn("Variante inválida.");
    }
    const children = ts.isJsxElement(node.parent) ? node.parent.children.filter(c => !ts.isJsxText(c) || c.text.trim()) : [];
    const icons = children.length && children.every(c => ts.isJsxSelfClosingElement(c) || ts.isJsxElement(c) && c.openingElement.tagName.getText() === "svg");
    if ((has("data-ap-icon-only") || tag === "IconButton" || icons || !children.length && !has("children")) &&
        !raw("aria-label").replace(/["'\s]/g, "") && !raw("aria-labelledby")) warn("Ação sem nome acessível.");
    if (has("style") || utility.test(raw("className"))) warn("Use tokens globais e mantenha somente layout local.");
  }
  function visit(node) {
    check(node);
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return errors;
}

export function inspectStyles(file, css) {
  const errors = [];
  postcss.parse(css, { from: file }).walkDecls(decl => {
    const selector = decl.parent.selector?.replace(/:(?:not|has)\([^)]*\)/g, "") ?? "";
    const targets = /\[data-ap-(?:button|chip|disclosure)\b|::file-selector-button|^(?:button|summary|\.btn|\.cta)(?:$|:)/.test(selector);
    if (/^--ap-(?:action|control|checkout|primary|secondary|destructive)\b/.test(decl.prop) ||
        targets && visual.test(decl.prop) ||
        decl.important && /(?:\bbutton\b|Button\b|\.primary\b|\.secondary\b|summary\b)/.test(selector) && visual.test(decl.prop)) {
      errors.push(file + ":" + decl.source.start.line + " " + selector + " → " + decl.prop);
    }
  });
  return errors;
}

export function inspectProject() {
  const errors = [];
  for (const folder of ["app", "components", "../radar-academico/src"]) {
    const root = join(web, folder);
    for (const name of readdirSync(root, { recursive: true })) {
      if (!/\.(?:[jt]sx|css|ts)$/.test(name) || /(?:__tests__|\.test\.|apogee-actions\.css$)/.test(name)) continue;
      const file = join(folder, name);
      const source = readFileSync(join(web, file), "utf8");
      if (/\.module\.css$/.test(name)) errors.push(...inspectStyles(file, source));
      if (/\.[jt]sx$/.test(name)) errors.push(...inspectMarkup(file, source));
      if (name.endsWith(".ts")) {
        for (const [tag] of source.matchAll(/<(?:button|summary)\b[^>]*>/g)) {
          if (!/data-ap-(?:button="(?:primary|secondary|checkout|destructive)"|disclosure)/.test(tag) ||
              tag.startsWith("<button") && !/type="(?:button|submit|reset)"/.test(tag)) errors.push(file + " HTML sem padrão de ação.");
        }
      }
    }
  }
  return errors;
}
