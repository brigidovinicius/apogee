import "server-only";
import { getSql } from "@/lib/members/db";
import { requireSignedInMember } from "@/lib/members/dal";
import { FIRST_DEPLOY_GUIDE } from "./first-deploy-guide";

export async function firstDeployActivity(next: string) {
  const member = await requireSignedInMember(next);
  const [activity] = await getSql()<{ name: string; completed: boolean }[]>`
    select a.name, (p.completed_at is not null) as completed
    from member_learning_activity a
    join member_learning_module m on m.id = a.module_id
    join member_learning_track t on t.id = m.track_id
    left join member_learning_progress p on p.activity_id = a.id and p.user_id = ${member.id}
    where a.id = ${FIRST_DEPLOY_GUIDE.activityId}
      and a.status = 'published' and m.status = 'published' and t.status = 'published'
  `;
  return { member, activity };
}

export async function saveFirstDeployProgress(memberId: string, completed: boolean) {
  return getSql().begin(async tx => {
    const [account] = await tx`select id from "user" where id = ${memberId} and blocked = false for share`;
    if (!account) return false;

    const [activity] = await tx`
      select a.id from member_learning_activity a
      join member_learning_module m on m.id = a.module_id
      join member_learning_track t on t.id = m.track_id
      where a.id = ${FIRST_DEPLOY_GUIDE.activityId}
        and a.status = 'published' and m.status = 'published' and t.status = 'published'
      for share of a, m, t
    `;
    if (!activity) return false;

    if (completed) await tx`
      insert into member_learning_progress (user_id, activity_id) values (${memberId}, ${FIRST_DEPLOY_GUIDE.activityId})
      on conflict do nothing
    `;
    else await tx`
      delete from member_learning_progress where user_id = ${memberId} and activity_id = ${FIRST_DEPLOY_GUIDE.activityId}
    `;
    return true;
  });
}
