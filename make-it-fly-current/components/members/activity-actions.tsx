import Link from "next/link";
import { updateActivity } from "@/app/membros/minha-atividade/actions";
import { ACTIVITY_PATH, activityFor, participationEditions, started } from "@/lib/members/activity";
import { WORKSHOP } from "@/lib/eventos/catalogo";
import type { StudentOpportunity } from "@/lib/opportunities/types";

export async function ActivityActions({userId, item}: {userId: string; item?: StudentOpportunity}) {
  const id = item?.id ?? WORKSHOP.slug;
  const activity = await activityFor(userId, id).catch(() => null);
  if (!activity) return <p role="status">Favoritos e participações indisponíveis no momento.</p>;
  const favorite = activity.favorites.length > 0;
  const editions = item ? participationEditions(item) : [{id:"",name:"",date:WORKSHOP.startsAt}];
  return <div data-ap-card-actions="">
    {item && <form action={updateActivity.bind(null,id,"",favorite ? "unfavorite" : "favorite")}>
      <button type="submit" data-ap-button="secondary" aria-pressed={favorite}>{favorite ? "Remover dos favoritos" : "Favoritar"}</button>
    </form>}
    {editions.map(({id:edition, name, date}) => {
      const present = activity.participations.some(p => p.edition === edition);
      return (present || started(date)) && <form key={edition} action={updateActivity.bind(null,id,edition,present ? "withdraw" : "attend")}>
        <button type="submit" data-ap-button="secondary" aria-pressed={present}>{present ? "Retirar participação" : "Participei"}{name && " · " + name}</button>
      </form>;
    })}
    <Link href={ACTIVITY_PATH} data-ap-button="secondary">Favoritos e participações</Link>
  </div>;
}
