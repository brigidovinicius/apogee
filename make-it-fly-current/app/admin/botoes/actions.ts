"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/access";
import { isActionModel, readActionModel, saveActionModel } from "@/lib/action-model";

const path = "/admin/botoes";

export async function applyActionModel(data: FormData) {
  const admin = await requireAdmin(path);
  const model = data.get("model");
  if (!isActionModel(model)) redirect(path + "?estado=invalido");
  const previous = await readActionModel();
  if (previous !== data.get("previous")) redirect(path + "?estado=atualizado");
  if (previous !== model) {
    try {
      await saveActionModel(model);
    } catch {
      redirect(path + "?estado=erro");
    }
    console.info("Modelo de botões alterado", { adminId: admin.id, previous, model });
    revalidatePath(path);
  }
  redirect(path + "?estado=salvo");
}
