import "server-only";
import { getSql } from "@/lib/members/db";
import { communityAccess } from "@/lib/billing/community-store";
import { canOpenChapter } from "./implementation-access";
import { deliverableMember } from "./store";
import { firstDeployActivityIds } from "./first-deploy-guide";

const [editorialId, starterId] = firstDeployActivityIds;

export async function firstDeployActivity(next: string) {
  const { member, access } = await deliverableMember(next);
  if (!access.allowed || !canOpenChapter(1, member.role)) return { member, access, activity: null };

  const [activity] = await getSql()<{ id: string; name: string; completed: boolean }[]>`
    select a.id, a.name, (p.completed_at is not null) as completed
    from member_learning_activity a
    join member_learning_module m on m.id = a.module_id
    join member_learning_track t on t.id = m.track_id
    left join member_learning_progress p on p.activity_id = a.id and p.user_id = ${member.id}
    where a.id in (${editorialId}, ${starterId})
      and a.status = 'published' and m.status = 'published' and t.status = 'published'
    order by (a.id = ${editorialId}) desc
    limit 1
  `;
  return { member, access, activity };
}

export async function saveFirstDeployProgress(memberId: string, completed: boolean) {
  return getSql().begin(async tx => {
    const [account] = await tx`select role from "user" where id = ${memberId} and blocked = false for share`;
    // A stale form must not write progress after a chapter closes or an admin is demoted.
    if (!account || !canOpenChapter(1, account.role)) return false;
    if (account.role !== "admin" && !(await communityAccess(memberId, process.env.STRIPE_MODE !== "test", tx)).active) return false;

    const [activity] = await tx`
      select a.id from member_learning_activity a
      join member_learning_module m on m.id = a.module_id
      join member_learning_track t on t.id = m.track_id
      where a.id in (${editorialId}, ${starterId})
        and a.status = 'published' and m.status = 'published' and t.status = 'published'
      order by (a.id = ${editorialId}) desc
      limit 1
      for share of a, m, t
    `;
    if (!activity) return false;

    if (completed) await tx`
      insert into member_learning_progress (user_id, activity_id) values (${memberId}, ${activity.id})
      on conflict do nothing
    `;
    else await tx`
      delete from member_learning_progress where user_id = ${memberId} and activity_id = ${activity.id}
    `;
    return true;
  });
}
