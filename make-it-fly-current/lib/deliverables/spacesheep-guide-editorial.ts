import { defaultTreeAdapter, html, parse, parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { resources } from "../../components/community/first-deploy/content";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

// Only these stable editorial blocks from the authoring document can update the guide.
const sourceBlocks = {
  HERO_LEAD: ["hero-lead", "p"],
  FIRST_TITLE: ["title-etapa-1", "h2"],
  PRD_INTRO: ["desc-prd", "p"],
  PETAGENDA: ["box-case", "div"],
  INFRA_TITLE: ["title-etapa-2", "h2"],
  HOSTING_INTRO: ["lead-comandos", "p"],
  DRIZZLE_INTRO: ["para-drizzle-intro", "p"],
  DRIZZLE_SAFETY: ["para-drizzle-safety", "p"],
  VALIDATION_TITLE: ["title-etapa-3", "h2"],
  CATALOG_TITLE: ["title-catalogo", "h2"],
  CATALOG_INTRO: ["desc-catalogo", "p"],
  PROMPT_1: ["prompt-text-1", "div"],
  PROMPT_2: ["prompt-text-2", "div"],
} as const;

type Slot = keyof typeof sourceBlocks;
export type GuideEditorial = Record<Slot, string>;
const slots = Object.keys(sourceBlocks) as Slot[];
const formatting = new Set(["strong", "em", "b", "i", "code", "span"]);
const approvedHrefs = new Set<string>(resources.map(([, , href]) => href));

export const escapeGuideText = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const isElement = (node: Node): node is Element => defaultTreeAdapter.isElementNode(node) && node.namespaceURI === html.NS.HTML;
const attribute = (node: Element, name: string) => node.attrs.find(attr => attr.name === name)?.value;

function renderEditorial(node: Node): { markup: string; text: string } {
  if (defaultTreeAdapter.isTextNode(node)) return { markup: escapeGuideText(node.value), text: node.value };
  if (defaultTreeAdapter.isCommentNode(node)) return { markup: "", text: "" };
  if (!isElement(node)) throw new Error("unsupported_element");
  const tag = node.tagName;
  if (tag === "br") return { markup: "<br>", text: "\n" };
  if (tag !== "a" && !formatting.has(tag)) throw new Error("unsupported_element");
  const children = renderChildren(node.childNodes);
  if (tag === "a") {
    const href = attribute(node, "href");
    if (!href || !approvedHrefs.has(href)) throw new Error("unapproved_link");
    const safeHref = escapeGuideText(href).replaceAll('"', "&quot;");
    return { markup: `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${children.markup}</a>`, text: children.text };
  }
  if (tag === "span") return children;
  return { markup: `<${tag}>${children.markup}</${tag}>`, text: children.text };
}

function renderChildren(nodes: Node[]) {
  const fragments = nodes.map(renderEditorial);
  return { markup: fragments.map(part => part.markup).join(""), text: fragments.map(part => part.text).join("") };
}

function validatedSlot(slot: Slot, nodes: Node[]) {
  const { markup, text } = renderChildren(nodes);
  if (!text.trim() || text.length > 12_000 || markup.length > 24_000) throw new Error("invalid_block");
  // The Copy prompt controls use plain text and need to preserve line breaks.
  return slot.startsWith("PROMPT_") ? escapeGuideText(text.trim()) : markup.trim();
}

export function readGuideEditorial(source: string): GuideEditorial {
  const found = new Map<Slot, Element[]>();
  const queue: Node[] = [...parse(source, { scriptingEnabled: false }).childNodes];
  while (queue.length) {
    const node = queue.pop()!;
    if (!isElement(node)) continue;
    const editorialId = attribute(node, "data-ss-id");
    const id = attribute(node, "id");
    for (const slot of slots) {
      const [marker, tag] = sourceBlocks[slot];
      if ((slot.startsWith("PROMPT_") ? id : editorialId) !== marker) continue;
      if (node.tagName !== tag) throw new Error("invalid_block");
      const elements = found.get(slot) ?? [];
      elements.push(node);
      found.set(slot, elements);
    }
    for (const child of node.childNodes) queue.push(child);
  }
  return Object.fromEntries(slots.map(slot => {
    const elements = found.get(slot);
    if (elements?.length !== 1) throw new Error("missing_or_duplicate_block");
    const block = elements[0];
    const contents = slot === "PETAGENDA"
      ? block.childNodes.filter(isElement).find(element => element.tagName === "p")?.childNodes
      : block.childNodes;
    if (!contents) throw new Error("missing_block_content");
    return [slot, validatedSlot(slot, contents)];
  })) as GuideEditorial;
}

export function readGuidePrompts(source: string): Pick<GuideEditorial, "PROMPT_1" | "PROMPT_2"> {
  const prompts = new Map<string, Element>();
  const pending: Node[] = [...parse(source, { scriptingEnabled: false }).childNodes];
  while (pending.length) {
    const node = pending.pop()!;
    if (!isElement(node)) continue;
    const id = attribute(node, "id");
    if (id === "prompt-text-1" || id === "prompt-text-2") {
      if (prompts.has(id)) throw new Error("missing_or_duplicate_block");
      prompts.set(id, node);
    }
    for (const child of node.childNodes) pending.push(child);
  }
  const first = prompts.get("prompt-text-1");
  const second = prompts.get("prompt-text-2");
  if (!first || !second) throw new Error("missing_or_duplicate_block");
  return { PROMPT_1: validatedSlot("PROMPT_1", first.childNodes), PROMPT_2: validatedSlot("PROMPT_2", second.childNodes) };
}

export function readCachedGuideEditorial(value: unknown, hasLayout = false): Partial<GuideEditorial> {
  if (!value || typeof value !== "object") throw new Error("invalid_cached_content");
  const source = value as Record<string, unknown>;
  const cachedSlots = hasLayout ? slots.filter(slot => slot.startsWith("PROMPT_")) : slots;
  return Object.fromEntries(cachedSlots.map(slot => {
    const markup = source[slot];
    if (typeof markup !== "string" || markup.length > 24_000) throw new Error("invalid_cached_block");
    return [slot, validatedSlot(slot, parseFragment(markup).childNodes)];
  })) as Partial<GuideEditorial>;
}
