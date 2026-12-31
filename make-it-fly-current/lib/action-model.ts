import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export const actionModels = [
  { id: "A", name: "Essencial", description: "Cantos redondos e ícone simples." },
  { id: "B", name: "Círculo", description: "Cantos redondos e ícone em destaque." },
  { id: "C", name: "Painel", description: "Cantos suaves e linha entre ícone e texto." },
] as const;
export type ActionModel = typeof actionModels[number]["id"];

export function isActionModel(value: unknown): value is ActionModel {
  return actionModels.some(model => model.id === value);
}

// The site's named volume survives web releases. No database access on public pages.
const file = join(process.cwd(), ".next/cache/apogee/action-model");

export async function readActionModel(): Promise<ActionModel> {
  try {
    const model = (await readFile(file, "utf8")).trim();
    if (isActionModel(model)) return model;
    console.warn("Modelo de botões desconhecido. Usando C.");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("Não foi possível ler o modelo de botões. Usando C.");
    }
  }
  return "C";
}

export async function saveActionModel(model: ActionModel) {
  if (!isActionModel(model)) throw new Error("Modelo de botões inválido.");
  await mkdir(dirname(file), { recursive: true });
  const temporary = file + "." + randomUUID();
  await writeFile(temporary, model, { flag: "wx", mode: 0o600 });
  await rename(temporary, file);
}

// Sandboxed lessons don't inherit the root layout. Only stamp the exported stylesheet.
export async function withActionModel(document: string) {
  const model = await readActionModel();
  return model === "C" ? document : document.replace(/<html\b/i, '<html data-ap-action-model="' + model + '"');
}
