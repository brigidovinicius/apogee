import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import postcss from "postcss";

const web = fileURLToPath(new URL("../", import.meta.url));
const archived = new Set(["components/ui/hyperdrive-hero.tsx", "components/ui/landing-page.tsx",
  "components/ui/button.tsx", "components/published/make-it-fly-v2.tsx",
  "components/published/make-it-fly-v2.module.css", "components/landing/make-it-fly-v2.module.css"]);
const controls = {
  "components/ui/glass-dialog.tsx": ["window-close", "window-minimize", "window-zoom", "window-prev", "window-next"],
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
const utility = /(?:^|["'\s:\x60])!?(?:bg-|text-|border(?:-|\b)|rounded|font-|shadow|p[xytrblse]?-|size-|h-|min-h-|max-h-|gap-|leading-|tracking-|outline-|opacity-)/;
const visual = /^(?:background|border|color$|box-shadow|(?:-webkit-)?backdrop-filter|filter$|font|letter-spacing|line-height|padding|gap|opacity|outline|text-transform|(?:min-|max-)?(?:height|block-size)$)/;

function values(node) {
  if (!node) return [];
  if (ts.isJsxExpression(node)) return values(node.expression);
  if (ts.isParenthesizedExpression(node)) return values(node.expression);
  if (ts.isConditionalExpression(node)) return [...values(node.whenTrue), ...values(node.whenFalse)];
  return [ts.isStringLiteralLike(node) ? node.text : null];
}

// Check only explicit purchase intent. Support, billing history and newsletter
// subscriptions remain ordinary actions, even if their text mentions a purchase.
const paymentLabel = /^(?:comprar\b|adquirir (?:treinamento|curso|acesso)\b|assinar(?:$|\s+(?:agora|plano|o plano|por|a comunidade)\b)|(?:ir|continuar|prosseguir) para (?:o )?pagamento\b|finalizar (?:a )?compra\b|pagar(?:$| agora\b| R\$))/i;
function paymentText(node) {
  if (!node) return false;
  if (ts.isJsxText(node) || ts.isStringLiteralLike(node)) return paymentLabel.test(node.text.trim());
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node)) return paymentText(node.expression);
  if (ts.isJsxElement(node)) return node.children.some(paymentText);
  if (ts.isConditionalExpression(node)) return paymentText(node.whenTrue) || paymentText(node.whenFalse);
  if (ts.isPropertyAccessExpression(node)) return node.expression.getText() === "actionLabels" && ["pay", "subscribe"].includes(node.name.text);
  return false;
}

function hasName(node) {
  if (!node) return false;
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node)) return hasName(node.expression);
  if (ts.isConditionalExpression(node)) return hasName(node.whenTrue) && hasName(node.whenFalse);
  if (ts.isStringLiteralLike(node)) return Boolean(node.text.trim());
  return !["undefined", "null", "false", "true"].includes(node.getText());
}

export function inspectMarkup(file, source, classes = new Map()) {
  if (archived.has(file)) return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const errors = [];
  const modules = new Map();
  const aliases = new Map();
  for (const stmt of tree.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    const imports = stmt.importClause?.namedBindings;
    if (imports && /(?:^|\/)ui\/actions(?:\.tsx)?$/.test(stmt.moduleSpecifier.text)) {
      if (ts.isNamespaceImport(imports)) {
        for (const name of components) aliases.set(imports.name.text + "." + name, name);
      } else {
        for (const item of imports.elements) {
          if (item.propertyName && components.has(item.propertyName.text)) aliases.set(item.name.text, item.propertyName.text);
        }
      }
    }
    if (stmt.importClause?.name && stmt.moduleSpecifier.text.endsWith(".css")) {
      const path = stmt.moduleSpecifier.text;
      modules.set(stmt.importClause.name.text, path.startsWith("@/") ? path.slice(2) : join(dirname(file), path));
    }
  }
  const special = new Set(controls[file]);
  const base = file === "components/ui/actions.tsx";
  const report = (node, message) => errors.push(file + ":" + (tree.getLineAndCharacterOfPosition(node.getStart()).line + 1) + " " + message);
  function check(node) {
    if (ts.isCallExpression(node) && /^(window|globalThis)\.(confirm|alert|prompt)$/.test(node.expression.getText(tree))) {
      report(node, "Use GlassDialog ou ConfirmAction para janelas da Apogee.");
    }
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
    const localTag = node.tagName.getText(tree);
    const tag = aliases.get(localTag) ?? localTag;
    const attrs = new Map(node.attributes.properties.filter(ts.isJsxAttribute).map(a => [a.name.getText(tree), a.initializer]));
    const has = key => attrs.has(key);
    const raw = key => attrs.get(key)?.getText(tree) ?? "";
    const allowed = (key, options) => {
      const list = values(attrs.get(key));
      return list.length && list.every(value => options.includes(value));
    };
    const warn = message => report(node, "<" + tag + "> " + message);
    if (file !== "components/ui/glass-dialog.tsx" && tag !== "GlassDialog" &&
        (tag === "dialog" || allowed("role", ["dialog", "alertdialog"]))) warn("Use GlassDialog.");
    if (has("popover") && !has("data-ap-popup")) warn("Use data-ap-popup na superfície flutuante.");
    if (base) return;
    if (has("data-ap-icon-only") && !has("data-ap-button") && tag !== "IconButton") warn("Ícone sem papel de ação.");
    if (tag === "span" && has("data-ap-button")) {
      const owner = ts.findAncestor(node, p => ts.isJsxElement(p)
        && ["a", "Link", "button"].includes(p.openingElement.tagName.getText()));
      if (!owner) warn("Uma legenda de ação deve pertencer a um único link ou botão.");
    }
    if (allowed("role", ["button"]) || tag === "input" && allowed("type", ["submit", "image", "button", "reset"])) warn("Use um botão nativo ou ActionButton.");
    if (has("data-ap-size") && !allowed("data-ap-size", ["standard", "large"])) warn("Tamanho fora do padrão.");
    const roles = ["data-ap-button", "data-ap-chip", "data-ap-disclosure", "data-ap-control", "data-star"].filter(has);
    const wrapper = components.has(tag);
    const link = ["a", "Link", "ActionLink"].includes(tag);
    const action = roles.length || wrapper || tag === "button" || tag === "summary";
    if (wrapper && has("size") && !allowed("size", ["standard", "large"])) warn("Tamanho fora do padrão.");
    const children = ts.isJsxElement(node.parent) ? node.parent.children.filter(c => !ts.isJsxText(c) || c.text.trim()) : [];
    if (action || link) {
      const checkout = values(attrs.get("href")).some(url => /^https:\/\/(?:buy|checkout)\.stripe\.com\//i.test(url ?? ""));
      if ((checkout || paymentText(attrs.get("aria-label")) || paymentText(attrs.get("children")) || children.some(paymentText))
          && !allowed(wrapper ? "variant" : "data-ap-button", ["checkout"])) {
        warn("Compras e assinaturas exigem a variante checkout.");
      }
    }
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
    const icons = children.length && children.every(c => ts.isJsxSelfClosingElement(c) || ts.isJsxElement(c) && c.openingElement.tagName.getText() === "svg");
    if ((has("data-ap-icon-only") || tag === "IconButton" || icons || !children.some(hasName) && !hasName(attrs.get("children"))) &&
        !hasName(attrs.get("aria-label")) && !hasName(attrs.get("aria-labelledby"))) warn("Ação sem nome acessível.");
    const remember = (sheet, name) => {
      if (!classes.has(sheet)) classes.set(sheet, new Set());
      classes.get(sheet).add(name);
    };
    for (const [, mod, name] of raw("className").matchAll(/(\w+)(?:\.|\[["'])([\w-]+)/g)) {
      if (modules.has(mod)) remember(modules.get(mod), name);
    }
    for (const value of values(attrs.get("className"))) {
      for (const name of value?.split(/\s+/) ?? []) if (name) remember("*", name);
    }
    if (has("style") || utility.test(raw("className")) || /(?:^|["'\s:])!?(?:backdrop-|ring-|from-|to-|via-|glass-)/.test(raw("className"))) warn("Use tokens globais e mantenha somente layout local.");
  }
  function visit(node) {
    check(node);
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return errors;
}

function actionSelector(part, names) {
  if (part.includes(":not(:where([data-ap-button],[data-ap-chip],[data-ap-disclosure]))")) return false;
  const last = part.replace(/:(?:not|has)\([^)]*\)/g, "").trim().split(/[>+~\s]+/).at(-1);
  if (/::(?:before|after)/.test(last)) return false;
  return /\[data-ap-(?:button|chip|disclosure)\b|::file-selector-button|^(?:button|summary|\.btn|\.cta)(?:$|[.:\[])/.test(last)
    || [...last.matchAll(/\.([\w-]+)/g)].some(([, name]) => names?.has(name));
}

export function inspectStyles(file, css, classes = new Map()) {
  const errors = [];
  const names = classes.get(file.endsWith(".module.css") ? file : "*");
  postcss.parse(css, { from: file }).walkDecls(decl => {
    const selector = decl.parent.selector ?? "";
    if (/^--ap-(?:action|control|checkout|primary|secondary|destructive|glass|glint)\b/.test(decl.prop) ||
        visual.test(decl.prop) && decl.parent.selectors?.some(part => actionSelector(part, names))) {
      errors.push(file + ":" + decl.source.start.line + " " + selector + " → " + decl.prop);
    }
  });
  return errors;
}

export function inspectProject(scope = "all") {
  const errors = [];
  const classes = new Map();
  const styles = new Map();
  for (const folder of scope === "radar" ? ["public"] : ["public", "content"]) {
    if (!existsSync(join(web, folder))) continue;
    for (const name of readdirSync(join(web, folder), { recursive: true })) {
      if (!name.endsWith(".html")) continue;
      const file = join(folder, name);
      const html = readFileSync(join(web, file), "utf8");
      if (file === "content/learning/out-of-office.html") continue;
      if (/<(?:button|summary)\b|<input\b[^>]*\btype=["']?(?:button|submit|reset|image)\b/i.test(html) &&
          !html.includes("/* Generated by scripts/sync_actions.py from apogee.css. */"))
        errors.push(file + " precisa usar as ações do exportador de documentos.");
    }
  }
  // A Docker build only receives the files belonging to its own application.
  const folders = scope === "radar" ? ["src"] : ["app", "components", "src", "pages", "lib", "features", "ui", "styles", "widgets"];
  if (scope === "all") folders.push("../radar-academico/src");
  for (const folder of folders) {
    const root = join(web, folder);
    if (!existsSync(root)) {
      if (["app", "components", "../radar-academico/src"].includes(folder) || scope === "radar")
        errors.push(folder + " ausente na validação de ações.");
      continue;
    }
    for (const name of readdirSync(root, { recursive: true })) {
      if (!/\.(?:[jt]sx?|css|mdx)$/.test(name) || /(?:__tests__|\.test\.)/.test(name) || (folder === "src" || folder === "../radar-academico/src") && name === "app/apogee-actions.css") continue;
      const file = join(folder, name);
      if (archived.has(file)) continue;
      const source = readFileSync(join(web, file), "utf8");
      if (/\.css$/.test(name)) styles.set(file, source);
      if (/\.(?:[jt]sx|js|mdx)$/.test(name)) errors.push(...inspectMarkup(file, source, classes));
      if (name.endsWith(".ts") || name.endsWith(".js")) {
        for (const [tag] of source.matchAll(/<(?:button|summary)\b[^>]*>/g)) {
          if (!/data-ap-(?:button="(?:primary|secondary|checkout|destructive)"|disclosure)/.test(tag) ||
              tag.startsWith("<button") && !/type="(?:button|submit|reset)"/.test(tag)) errors.push(file + " HTML sem padrão de ação.");
        }
      }
    }
  }
  for (const [file, css] of styles) errors.push(...inspectStyles(file, css, classes));
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const scope = process.argv[2];
  if (!["web", "radar"].includes(scope)) throw new Error("Informe web ou radar.");
  const errors = inspectProject(scope);
  const layout = readFileSync(join(web, scope === "web" ? "app/layout.tsx" : "src/app/layout.tsx"), "utf8");
  if (!layout.includes("data-ap-standalone") || !layout.includes("<ActionLight"))
    errors.push("O layout raiz deve aplicar o padrão de ações a todas as páginas.");
  const css = scope === "web" ? layout : readFileSync(join(web, "src/app/globals.css"), "utf8");
  if (!css.includes(scope === "web" ? "/design-system/apogee.css" : "apogee-actions.css"))
    errors.push("Folha de ações globais ausente.");
  if (errors.length) throw new Error("Ações fora do padrão global\n" + errors.join("\n"));
  console.log("Botões e páginas seguem o contrato global de ações.");
}
