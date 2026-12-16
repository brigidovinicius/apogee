import "server-only";
import { getSql } from "@/lib/members/db";
import { ownsCourse } from "@/lib/billing/course-store";
import { communityAccess } from "@/lib/billing/community-store";
import type { TeamRecord, TeamUpdate } from "./team-progress";

// Called only after the implementation track's access check. The first row is the resume target.
export async function readTeamProgress(memberId: string) {
  return getSql()<TeamRecord[]>`
    select module, position, reached, completed, exercises
    from member_team_progress where user_id = ${memberId}
    order by touched_at desc, module desc
  `;
}

export async function saveTeamProgress(memberId: string, update: TeamUpdate) {
  return getSql().begin(async tx => {
    const [account] = await tx`select role from "user" where id = ${memberId} and blocked = false for share`;
    if (!account || (account.role !== "admin" &&
      !(await communityAccess(memberId, process.env.STRIPE_MODE !== "test", tx)).active &&
      !await ownsCourse(memberId, tx))) return false;
    const { module, position, reached, completed, exercises, touched } = update;
    // Only explicit toggles change completion. A late keepalive must not rewind the bookmark.
    await tx`
      insert into member_team_progress as p (user_id, module, position, reached, completed, exercises, touched_at)
      values (${memberId}, ${module}, ${position}, ${reached}, ${completed ?? false}, ${JSON.stringify(exercises)}::jsonb, ${touched})
      on conflict (user_id, module) do update set
        position = excluded.position,
        reached = greatest(p.reached, excluded.reached),
        completed = coalesce(${completed ?? null}::boolean, p.completed),
        exercises = p.exercises || excluded.exercises,
        touched_at = excluded.touched_at
      where excluded.touched_at > p.touched_at
    `;
    return true;
  });
}
