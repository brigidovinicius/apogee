"use server";

import { educationTracks } from "@/lib/deliverables/education-tracks";
import { revalidatePath } from "next/cache";
import { saveFirstDeployProgress } from "@/lib/deliverables/first-deploy-activity";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { requireSignedInMember } from "@/lib/members/dal";
import { consumeRateLimit } from "@/lib/members/rate-limit";

export type ProgressState = { message?: string; saved?: boolean };

export async function updateFirstDeployProgress(_: ProgressState, form: FormData): Promise<ProgressState> {
  const member = await requireSignedInMember(FIRST_DEPLOY_GUIDE.memberHref);
  const completed = form.get("completed");
  if (completed !== "true" && completed !== "false") return { message: "Escolha se deseja concluir ou reabrir a atividade." };
  try {
    if (!await consumeRateLimit(`learning-progress:${member.id}`, 60, 60)) return { message: "Aguarde um pouco antes de tentar novamente." };
    if (!await saveFirstDeployProgress(member.id, completed === "true")) return { message: "Atividade indisponível. Atualize a página." };
  } catch {
    return { message: "Não foi possível salvar seu progresso. Tente novamente." };
  }
  revalidatePath(educationTracks.implementacao.href);
  revalidatePath("/membros");
  revalidatePath(FIRST_DEPLOY_GUIDE.memberHref);
  return { message: completed === "true" ? "Atividade concluída na sua conta." : "Atividade reaberta.", saved: true };
}
