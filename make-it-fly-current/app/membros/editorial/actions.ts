"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { EditorState } from "@/app/admin/posts/actions";
import type { CatalogueFormState } from "@/app/admin/radar/actions";
import { editorialPath, requireEditorialCapability } from "@/lib/editorial/access";
import { saveEditorialDraft, type DraftBase, type DraftLocation } from "@/lib/editorial/drafts";
import { parseBlogDraft, parsePitch, parseRadarDraft } from "@/lib/editorial/forms";
import type { EditorialArea } from "@/lib/editorial/permissions";
import { publishEditorialDraft } from "@/lib/editorial/publications";

const conflict = "Outra pessoa salvou uma nova versão. Abra a revisão mais recente antes de tentar novamente.";
const locked = "Esta versão está em publicação ou já foi aplicada. Abra a versão mais recente da editoria.";

function openSavedDraft(area: EditorialArea, id: string): never {
  const areaPath = `${editorialPath}/${area}`;
  const draftPath = `${areaPath}/${id}`;
  revalidatePath(areaPath);
  revalidatePath(draftPath);
  redirect(`${draftPath}?salvo=1`);
}

export async function saveRadarDraft(draft: DraftLocation, base: DraftBase | null, _state: CatalogueFormState, form: FormData): Promise<CatalogueFormState> {
  await requireEditorialCapability(draft.revision > 0 || base ? "radar.edit" : "radar.create");
  const payload = parseRadarDraft(form);
  if (!payload) return { error: "Confira a fonte, as categorias, as datas e os campos da oportunidade." };

  const result = await saveEditorialDraft({ area: "radar", kind: "opportunity", draft, base, title: payload.title, payload });
  if (result.status === "forbidden") notFound();
  if (result.status === "conflict") return { error: conflict };
  if (result.status === "locked") return { error: locked };
  openSavedDraft("radar", result.id);
}

export async function saveBlogDraft(draft: DraftLocation, base: DraftBase | null, _state: EditorState, form: FormData): Promise<EditorState> {
  await requireEditorialCapability(draft.revision > 0 || base ? "blog.edit" : "blog.create");
  if (form.get("intent") !== "save") return { message: "Ação inválida para a revisão privada." };
  const { parsed, values } = parseBlogDraft(form);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] = "Confira este campo.";
    return {
      message: "Revise os campos indicados.",
      errors,
      values,
    };
  }
  const result = await saveEditorialDraft({ area: "blog", kind: "article", draft, base, title: parsed.data.title, payload: parsed.data });
  if (result.status === "forbidden") notFound();
  if (result.status === "conflict") return { message: conflict };
  if (result.status === "locked") return { message: locked };
  openSavedDraft("blog", result.id);
}

export async function savePitch(draft: DraftLocation, _state: EditorState, form: FormData): Promise<EditorState> {
  await requireEditorialCapability(draft.revision > 0 ? "blog.edit" : "blog.create");
  const parsed = parsePitch(form);
  if (!parsed.success) return {
    message: "Preencha o título, a justificativa e um link HTTPS se houver uma fonte.",
    values: {
      title: String(form.get("title") ?? "").slice(0, 140),
      source: String(form.get("source") ?? "").slice(0, 2000),
      rationale: String(form.get("rationale") ?? "").slice(0, 4000),
    },
  };
  const result = await saveEditorialDraft({ area: "blog", kind: "pitch", draft, base: null, title: parsed.data.title, payload: parsed.data });
  if (result.status === "forbidden") notFound();
  if (result.status === "conflict") return { message: conflict };
  if (result.status === "locked") return { message: locked };
  openSavedDraft("blog", result.id);
}

export async function publishRevision(area: EditorialArea, draft: DraftLocation, form: FormData) {
  await requireEditorialCapability(`${area}.publish`);
  const areaPath = `${editorialPath}/${area}`;
  const draftPath = `${areaPath}/${draft.id}`;
  if (form.get("confirmar") !== "on") redirect(`${draftPath}?publicacao=confirm`);

  const result = await publishEditorialDraft(area, draft);
  if (result.status === "forbidden") notFound();
  revalidatePath(areaPath);
  revalidatePath(draftPath);
  if (result.status === "applied") {
    if (area === "blog") {
      revalidatePath("/blog");
      revalidatePath("/membros/blog");
      revalidatePath("/admin/posts");
      if (result.slug) {
        revalidatePath(`/blog/${result.slug}`);
        revalidatePath(`/membros/blog/${result.slug}`);
      }
    } else {
      revalidatePath("/oportunidades");
      revalidatePath("/membros/oportunidades");
      revalidatePath("/admin/radar");
      revalidatePath("/admin/curadoria");
    }
    revalidatePath("/sitemap.xml");
  }
  redirect(`${draftPath}?publicacao=${result.status}`);
}
