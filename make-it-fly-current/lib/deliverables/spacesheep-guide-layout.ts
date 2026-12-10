import { defaultTreeAdapter as tree, html, parse, parseFragment, serialize, type DefaultTreeAdapterTypes } from "parse5";
import { resources } from "../../components/community/first-deploy/content";
import { escapeGuideText } from "./spacesheep-guide-editorial";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
type Parent = DefaultTreeAdapterTypes.ParentNode;

const sourceWidgets = {
  BRAND: "badge-trail",
  CONTENTS: "nav-toc",
  PRD: "card-form-prd",
  INFRA_INTRO: "desc-infra",
  TRACKS: "tabs-track",
  NEXT: "#track-next-indicator",
  RESUME: "@resumeNext()",
  VPS: "#vps-offer",
  CHECKLIST: "#checklist-container",
  DELIVERY_INTRO: "desc-valida",
  PROMPT_1: "card-prompt-1",
  PROMPT_2: "card-prompt-2",
  AUDIT: "card-auditoria",
  SEARCH: "#resource-search",
  RESULT_COUNT: "#resource-count",
  RESULTS: "#resource-grid",
  PRIVACY: "note-footer",
} as const;

type Widget = keyof typeof sourceWidgets;
const widgets = Object.keys(sourceWidgets) as Widget[];
const baseSections = ["primeira-versao", "infraestrutura", "valide-entrega", "catalogo"];
const aliases: Record<string, string> = { "etapa-1": "primeira-versao", "etapa-2": "infraestrutura", "etapa-3": "valide-entrega" };
const tags = new Set("a abbr article aside b blockquote br caption code dd del details div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img kbd li main mark nav ol p pre s samp section small span strong sub summary sup table tbody td th thead time tr ul".split(" "));
const discard = new Set("base button embed form frame iframe input link meta object option script select style template textarea".split(" "));
const protectedClasses = new Set(["toc-link", "track-btn", "manual-copy", "manual-copy-panel", "track-tabs", "footer-note"]);
const approvedHrefs = new Set<string>(resources.map(([, , href]) => href));
const safeId = /^[a-z][a-z0-9_-]{0,79}$/i;
const reservedIds = /^(?:prd-|audit-|task-|resource-|track-|next-step|tab-|vps-|checklist-container$|stripe-prompt$|project-instructions$|prompt-text-|download-content$|validation-title$)/;
const cssFile = /^(?:[a-z0-9_-][a-z0-9_.-]*\/)*[a-z0-9_-][a-z0-9_.-]*\.css$/i;

export type GuideLayout = {
  body: string;
  css: string;
  sections: { id: string; title: string }[];
};

const element = (node: Node): node is Element => tree.isElementNode(node) && node.namespaceURI === html.NS.HTML;
const attr = (node: Element, name: string) => node.attrs.find(attribute => attribute.name === name)?.value;
const text = (node: Node): string => tree.isTextNode(node) ? node.value
  : element(node) && (node.tagName === "style" || !discard.has(node.tagName)) ? node.childNodes.map(text).join("") : "";
const isWidget = (name: string | undefined): name is Widget => !!name && Object.hasOwn(sourceWidgets, name);
const nodeId = (id: string) => Object.hasOwn(aliases, id) ? aliases[id] : id;

function findDescendant(parent: Parent, matches: (node: Element) => boolean): Element | undefined {
  const pending = [...parent.childNodes].reverse();
  while (pending.length) {
    const node = pending.pop()!;
    if (!element(node) || discard.has(node.tagName)) continue;
    if (matches(node)) return node;
    for (let index = node.childNodes.length - 1; index >= 0; index--) pending.push(node.childNodes[index]);
  }
}

function stylesheetPath(node: Element): string | undefined {
  if (node.tagName !== "link" || attr(node, "disabled") !== undefined
    || !attr(node, "rel")?.toLowerCase().split(/\s+/).includes("stylesheet")) return;
  const path = attr(node, "href")?.replace(/^(?:\.\/|\/)/, "");
  if (path && path.length <= 180 && cssFile.test(path)) return path;
}

function stylesheetText(node: Element, stylesheets: ReadonlyMap<string, string>) {
  if (node.tagName === "style") return text(node);
  const css = stylesheets.get(stylesheetPath(node) ?? "");
  const media = attr(node, "media")?.trim();
  if (!css) return "";
  if (!media) return css;
  if (/[{};<>]/.test(media)) throw new Error("invalid_layout");
  return `@media ${media} {\n${css}\n}`;
}

function safeCss(css: string) {
  // The iframe CSP prohibits external styles, fonts, images and requests. Keep
  // author CSS in a style element, with no way to terminate that HTML element.
  if (css.length > 80_000 || /<\/style/i.test(css)) throw new Error("invalid_layout");
  return css.replace(/#etapa-[123](?![a-z0-9_-])/gi, match => `#${nodeId(match.slice(1).toLowerCase())}`);
}

function findWidget(node: Element, fromCache: boolean): Widget | undefined {
  if (fromCache) {
    const marker = attr(node, "data-apogee-widget");
    return isWidget(marker) ? marker : undefined;
  }
  return widgets.find(widget => {
    const marker = sourceWidgets[widget];
    if (marker.startsWith("#")) return attr(node, "id") === marker.slice(1);
    if (marker.startsWith("@")) {
      return node.tagName === "button" && attr(node, "onclick")?.trim().replace(/;\s*$/, "") === marker.slice(1);
    }
    return attr(node, "data-ss-id") === marker;
  });
}

function normalizeLayout(source: Parent, css: string, fromCache: boolean): GuideLayout {
  const fragment = tree.createDocumentFragment();
  const usedWidgets = new Set<Widget>();
  const usedIds = new Set<string>();
  const sections: GuideLayout["sections"] = [];
  const links: Element[] = [];

  function render(nodes: Node[], parent: Parent, insideMain = false, depth = 0) {
    if (depth > 45) throw new Error("invalid_layout");
    for (const node of nodes) {
      if (tree.isTextNode(node)) {
        tree.insertText(parent, node.value);
        continue;
      }
      if (!element(node)) continue;
      const widget = findWidget(node, fromCache);
      if (widget) {
        if (usedWidgets.has(widget)) throw new Error("invalid_layout");
        usedWidgets.add(widget);
        tree.appendChild(parent, tree.createElement("span", html.NS.HTML, [{ name: "data-apogee-widget", value: widget }]));
        continue;
      }
      const tag = node.tagName;
      if (discard.has(tag) || attr(node, "class")?.split(/\s+/).includes("badge-preview")) continue;
      if (attr(node, "data-ss-id") === "auto-p-tp8oym" && text(node).includes("Versão de Avaliação")) continue;
      if (!tags.has(tag)) {
        render(node.childNodes, parent, insideMain, depth + 1);
        continue;
      }
      const clean = tree.createElement(tag, html.NS.HTML, []);
      const set = (name: string, value: string) => clean.attrs.push({ name, value });
      for (const { name, value } of node.attrs) {
        if (name === "class") {
          const classes = value.split(/\s+/).filter(name => safeId.test(name) && !protectedClasses.has(name));
          if (classes.length) set("class", classes.join(" "));
        }
        if (name === "data-ss-id" && safeId.test(value)) set(name, value);
        if (name === "style" && value.length <= 2_000) set(name, value);
        if (/^(?:aria-label|title|alt|datetime)$/.test(name) && value.length <= 300) set(name, value);
        if (/^(?:colspan|rowspan|width|height)$/.test(name) && /^\d{1,4}$/.test(value)) set(name, value);
        if (name === "open" && tag === "details") set(name, "");
      }
      let id = nodeId(attr(node, "id") ?? "");
      const heading = insideMain && (tag === "section" || (tag === "article" && element(parent) && parent.tagName === "main"))
        && findDescendant(node, child => child.tagName === "h2" || child.tagName === "h3");
      if (heading && !id) {
        const slug = text(heading).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
          .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
        id = `secao-${slug || sections.length + 1}`;
      }
      if (attr(node, "data-ss-id") === "title-etapa-3") id = "validation-title";
      if (safeId.test(id) && (!reservedIds.test(id) || (id === "validation-title" && attr(node, "data-ss-id") === "title-etapa-3"))) {
        if (usedIds.has(id)) throw new Error("invalid_layout");
        usedIds.add(id);
        set("id", id);
        if (heading) sections.push({ id, title: text(heading).replace(/\s+/g, " ").trim().slice(0, 160) });
      }
      if (tag === "a") {
        const href = attr(node, "href") ?? "";
        if (approvedHrefs.has(href)) {
          set("href", href);
          set("target", "_blank");
          set("rel", "noopener noreferrer");
        } else if (href.startsWith("#") && safeId.test(href.slice(1))) {
          set("href", `#${nodeId(href.slice(1))}`);
          links.push(clean);
        }
      }
      if (tag === "img") {
        const src = attr(node, "src") ?? "";
        if (!/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i.test(src)) continue;
        set("src", src);
        if (attr(clean, "alt") === undefined) set("alt", "");
      }
      tree.appendChild(parent, clean);
      render(node.childNodes, clean, insideMain || tag === "main", depth + 1);
    }
  }

  render(source.childNodes, fragment);
  const body = serialize(fragment);
  if (usedWidgets.size !== widgets.length || baseSections.some(id => !sections.some(section => section.id === id))
      || sections.length > 50 || body.length > 240_000 || !usedIds.has("validation-title")) {
    throw new Error("invalid_layout");
  }
  for (const link of links) if (!usedIds.has((attr(link, "href") ?? "").slice(1))) link.attrs = link.attrs.filter(item => item.name !== "href");
  return { body: serialize(fragment), css: safeCss(css), sections };
}

function documentParts(source: string) {
  const document = parse(source, { scriptingEnabled: false });
  const htmlNode = document.childNodes.find(element);
  const head = htmlNode?.childNodes.find((node): node is Element => element(node) && node.tagName === "head");
  const body = htmlNode?.childNodes.find((node): node is Element => element(node) && node.tagName === "body");
  return { body, head: head?.childNodes.filter(element) ?? [] };
}

export function guideStylesheetPaths(source: string): string[] {
  const paths = [...new Set(documentParts(source).head.flatMap(node => stylesheetPath(node) ?? []))];
  if (paths.length > 4) throw new Error("invalid_layout");
  return paths;
}

export function readGuideLayout(source: string, stylesheets: ReadonlyMap<string, string> = new Map()): GuideLayout | undefined {
  const { body, head } = documentParts(source);
  if (!body || !findDescendant(body, node => node.tagName === "main")) return;
  const css = head.map(node => stylesheetText(node, stylesheets)).join("\n");
  return normalizeLayout(body, css, false);
}

export function readCachedGuideLayout(value: unknown): GuideLayout | undefined {
  if (value === undefined) return;
  if (!value || typeof value !== "object" || !("body" in value) || !("css" in value)
    || typeof value.body !== "string" || value.body.length > 240_000 || typeof value.css !== "string") {
    throw new Error("invalid_layout");
  }
  return normalizeLayout(parseFragment(value.body, { scriptingEnabled: false }), value.css, true);
}

export function renderGuideLayout(layout: GuideLayout, widgetMarkup: Record<string, string>) {
  const contents = layout.sections.filter(({ id }) => id !== "primeira-versao" && id !== "infraestrutura").map(({ id, title }) =>
    `<li><a href="#${id}" class="toc-link">${escapeGuideText(title)}</a></li>`).join("");
  return layout.body.replace(/<span data-apogee-widget="([A-Z_\d]+)"><\/span>/g, (_, widget: Widget) => {
    const markup = widgetMarkup[widget];
    if (!markup) throw new Error("invalid_layout");
    return widget === "CONTENTS" ? markup.replace(/<ul class="toc-list" hidden>[\s\S]*?<\/ul>/, () => `<ul class="toc-list" hidden>${contents}</ul>`) : markup;
  });
}
