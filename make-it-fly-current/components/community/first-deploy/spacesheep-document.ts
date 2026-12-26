import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { escapeGuideText as escape, type GuideEditorial } from "@/lib/deliverables/spacesheep-guide-editorial";
import { renderGuideLayout, type GuideLayout } from "@/lib/deliverables/spacesheep-guide-layout";
import {
  auditTasks, HOSTINGER_VPS_URL, paymentPrompt, paymentSteps, projectInstructions, prompts, resources, tracks,
} from "./content";

const guideData = { hostingerVpsUrl: HOSTINGER_VPS_URL, resources, tracks };

const replacements: Record<string, string> = {
  FONTS: `
    @font-face { font-family: 'Public Sans'; src: url(data:font/woff2;base64,${readFileSync(join(process.cwd(), "app/fonts/public-sans-variable-latin.woff2"), "base64")}); font-weight: 100 900; font-display: swap; }
    @font-face { font-family: 'Apogee Editorial'; src: url(data:font/woff2;base64,${readFileSync(join(process.cwd(), "app/fonts/apogee-editorial-latin-400.woff2"), "base64")}); font-weight: 400; font-display: swap; }
  `,
  LOGO: `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), "public/brand/apogee-logo-white.svg"), "base64")}`,
  GUIDE_DATA: JSON.stringify(guideData).replaceAll("<", "\\u003c"),
  PROMPT_1: escape(prompts[0].text),
  PROMPT_2: escape(prompts[1].text),
  PROJECT_INSTRUCTIONS: `
    <details class="prompt-card">
      <summary data-ap-disclosure="">Prepare as instruções do projeto</summary>
      <pre id="project-instructions" class="prompt-text">${escape(projectInstructions)}</pre>
      <button type="button" data-ap-button="secondary" class="btn btn-secondary" onclick="copyPrompt('project-instructions', this)">Copiar instruções do projeto</button>
    </details>`,
  PAYMENTS: `
    <h3>Receber pagamentos com Stripe</h3>
    <p>Comece com Payment Links para usar a página hospedada pela Stripe. Use Checkout Sessions quando a aplicação precisar criar a compra e acompanhar o pedido.</p>
    <details class="prompt-card">
      <summary data-ap-disclosure="">Cadastrar um produto e ativar o checkout</summary>
      <ol class="payment-steps">${paymentSteps.map(step => `<li>${escape(step)}</li>`).join("")}</ol>
      <pre id="stripe-prompt" class="prompt-text">${escape(paymentPrompt)}</pre>
      <button type="button" data-ap-button="secondary" class="btn btn-secondary" onclick="copyPrompt('stripe-prompt', this)">Copiar prompt de checkout Stripe</button>
    </details>`,
  AUDIT: Object.entries(auditTasks).map(([key, [title, description]]) => `
    <li class="check-item"${key === "fictitious" ? "" : " hidden"}>
      <input type="checkbox" id="audit-${key}" data-audit="${key}">
      <label for="audit-${key}" class="check-content"><strong>${escape(title)}</strong>${escape(description)}</label>
    </li>`).join(""),
};

// A reviewed HTML export from the SpaceSheep authoring space, without its viewer runtime.
const bundledDocument = readFileSync(join(process.cwd(), "content/learning/first-deploy.spacesheep.html"), "utf8")
  .replace(/@@APOGEE_([A-Z_\d]+)@@/g, (marker, name: string) => {
    const replacement = replacements[name];
    if (replacement === undefined) throw new Error(`Unexpected guide marker ${marker}`);
    return replacement;
  });

export function spacesheepDocument(editorial?: Partial<GuideEditorial>, layout?: GuideLayout) {
  const local = bundledDocument.replace(/<!-- GUIDE:([A-Z_\d]+) -->([\s\S]*?)<!-- \/GUIDE:\1 -->/g,
    (_, slot: keyof GuideEditorial, fallback: string) => editorial?.[slot] ?? fallback);
  if (!layout) return local;

  const widgets = Object.fromEntries(Array.from(local.matchAll(/<!-- WIDGET:([A-Z_\d]+) -->([\s\S]*?)<!-- \/WIDGET:\1 -->/g),
    ([, name, markup]) => [name, markup]));
  widgets.PRD = replacements.PROJECT_INSTRUCTIONS + widgets.PRD;
  const body = renderGuideLayout(layout, widgets).replace(
    /(<h[23]\b[^>]*\bid="validation-title"[^>]*>)[\s\S]*?(<\/h[23]>)/,
    "$1Como deployar seu projeto$2",
  );
  // The layout has no scripts or inputs. Only this document's trusted script
  // runs, in a sandbox without origin privileges or external requests.
  const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
  return local
    .replace("<head>", `<head><meta http-equiv="Content-Security-Policy" content="${policy}">`)
    // Keep the guide's local type rules after imported editorial styles.
    .replace("<!-- SYNCED_STYLES -->", () => `<style>${layout.css}</style>`)
    .replace(/<body>[\s\S]*?<script>/, () => `<body>${body}<script>`);
}
