"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { editorialPath, requireEditorialCapability } from "@/lib/editorial/access";
import type { EditorialArea } from "@/lib/editorial/permissions";
import { suggestionSchema, type SuggestionFormState } from "@/lib/editorial/suggestion-fields";
import { retryEditorialRadarSuggestion, saveEditorialSuggestion, type SuggestionLocation } from "@/lib/editorial/suggestions";

const limits = { title: 180, rationale: 4000, sourceUrl: 2000, sourceDate: 10, topic: 80 };
const conflict = "A sugestão mudou. Recarregue a página para abrir a versão atual.";

function openSuggestion(area: EditorialArea, id: string): never {
  const path = `${editorialPath}/${area}/sugestoes`;
  revalidatePath(path);
  revalidatePath(`${path}/${id}`);
  redirect(`${path}/${id}`);
}

export async function submitEditorialSuggestion(area: EditorialArea, location: SuggestionLocation, _state: SuggestionFormState, form: FormData): Promise<SuggestionFormState> {
  await requireEditorialCapability(`${area}.edit`);
  const values = Object.fromEntries(Object.keys(limits).map(key => [key, form.get(key) ?? ""]));
  const parsed = suggestionSchema.safeParse(values);
  if (!parsed.success) return {
    message: "Confira o título, a descrição, a data e o link HTTPS.",
    values: Object.fromEntries(Object.entries(limits).map(([key, length]) =>
      [key, typeof values[key] === "string" ? values[key].slice(0, length) : ""])) as NonNullable<SuggestionFormState["values"]>,
  };
  const result = await saveEditorialSuggestion(area, location, parsed.data);
  if (result === "forbidden") notFound();
  if (result === "conflict") return { message: conflict, values: parsed.data };
  openSuggestion(area, location.id);
}

export async function retryRadarSuggestion(location: SuggestionLocation) {
  const result = await retryEditorialRadarSuggestion(location);
  if (result === "forbidden") notFound();
  openSuggestion("radar", location.id);
}
