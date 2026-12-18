import "server-only";
import { getSql } from "@/lib/members/db";
import { ownsCourse } from "@/lib/billing/course-store";
import { communityAccess } from "@/lib/billing/community-store";
import type { PresentationProgress, PresentationUpdate, SetupRecord, SetupUpdate, TeamRecord, TeamUpdate } from "./team-progress";

// Separate clocks keep earlier workbooks and the event independent of the setup.
export async function readSetupProgress(memberId: string) {
  return getSql()<SetupRecord[]>`
    select module, (exercises -> 'setup') - 'touched' as setup from member_team_progress
    where user_id = ${memberId} and exercises ? 'setup'
    order by (exercises #>> '{setup,touched}')::bigint desc, module desc
  `;
}

// Called only after the implementation track's access check. The first row is the resume target.
export async function readTeamProgress(memberId: string) {
  return getSql()<TeamRecord[]>`
    select module, position, reached, completed, exercises - 'presentation' - 'setup' as exercises
    from member_team_progress where user_id = ${memberId} and touched_at > 0
    order by touched_at desc, module desc
  `;
}

export async function readPresentationProgress(memberId: string): Promise<PresentationProgress> {
  const [row] = await getSql()<{ bookmark: PresentationProgress | null }[]>`
    select exercises -> 'presentation' as bookmark
    from member_team_progress where user_id = ${memberId} and module = 1
  `;
  const bookmark = row?.bookmark;
  return { position: bookmark?.position ?? 0, completed: bookmark?.completed ?? false };
}

export async function saveTeamProgress(memberId: string, update: TeamUpdate | PresentationUpdate | SetupUpdate) {
  return getSql().begin(async tx => {
    const [account] = await tx`select role from "user" where id = ${memberId} and blocked = false for share`;
    if (!account || (account.role !== "admin" &&
      !(await communityAccess(memberId, process.env.STRIPE_MODE !== "test", tx)).active &&
      !await ownsCourse(memberId, tx))) return false;
    if ("setup" in update) {
      const setup = { ...update.setup, touched: update.touched };
      await tx`
        insert into member_team_progress as p (user_id, module, position, reached, exercises, touched_at)
        values (${memberId}, ${update.module}, 0, 0, ${JSON.stringify({ setup })}::jsonb, 0)
        on conflict (user_id, module) do update set exercises = p.exercises || excluded.exercises
        where ${update.touched} > coalesce((p.exercises #>> '{setup,touched}')::bigint, 0)
      `;
      return true;
    }
    if ("presentation" in update) {
      // Use a separate JSON key and clock. Never change the prior modules' resume order or completion.
      const bookmark = { ...update.presentation, touched: update.touched };
      await tx`
        insert into member_team_progress as p (user_id, module, position, reached, exercises, touched_at)
        values (${memberId}, 1, 0, 0, ${JSON.stringify({ presentation: bookmark })}::jsonb, 0)
        on conflict (user_id, module) do update set exercises = p.exercises || excluded.exercises
        where ${update.touched} > coalesce((p.exercises #>> '{presentation,touched}')::bigint, 0)
      `;
      return true;
    }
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
