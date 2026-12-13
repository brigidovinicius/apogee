"use server";
import { revalidatePath } from "next/cache";
import { requireSignedInMember } from "@/lib/members/dal";
import { ACTIVITY_PATH, participationEditions, started } from "@/lib/members/activity";
import { radarOpportunityDetail } from "@/lib/opportunities/detail-access";
import { WORKSHOP, WORKSHOP_MEDIA_PATH } from "@/lib/eventos/catalogo";
import { getSql } from "@/lib/members/db";

export async function updateActivity(id: string, edition: string, action: string) {
  if (typeof id !== "string" || !/^[\w-]{1,200}$/.test(id) || typeof edition !== "string" || edition.length > 200) throw Error("Item inválido.");
  const member = await requireSignedInMember(ACTIVITY_PATH);
  const sql = getSql();
  if (action === "unfavorite") {
    await sql`delete from member_favorite where user_id=${member.id} and opportunity_id=${id}`;
  } else if (action === "withdraw") {
    await sql`delete from member_participation where user_id=${member.id} and item_id=${id} and edition=${edition}`;
  } else {
    const workshop = id === WORKSHOP.slug;
    const item = workshop ? null : (await radarOpportunityDetail(id, false)).opportunity;
    if (!workshop && !item) throw Error("Abra os detalhes antes de registrar sua atividade.");
    if (action === "favorite" && item) {
      await sql`insert into member_favorite (user_id, opportunity_id, title)
        values (${member.id}, ${id}, ${item.title}) on conflict do nothing`;
    } else if (action === "attend") {
      const options = item ? participationEditions(item) : [{ id: "", name: "", date: WORKSHOP.startsAt }];
      const selected = options.find(entry => entry.id === edition);
      if (!selected || !started(selected.date)) throw Error("A edição ainda não começou.");
      const title = (item?.title ?? WORKSHOP.title) + (selected.name ? " · " + selected.name : "");
      await sql`insert into member_participation(user_id, item_id, edition, title, event_date)
        values (${member.id}, ${id}, ${edition}, ${title}, ${selected.date?.slice(0,10) ?? null}) on conflict do nothing`;
    } else throw Error("Ação inválida.");
  }
  revalidatePath(ACTIVITY_PATH);
  revalidatePath(id === WORKSHOP.slug ? WORKSHOP_MEDIA_PATH : "/membros/oportunidades/" + id);
}
