import { withActionModel } from "@/lib/action-model";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { redirect } from "next/navigation";
import { implementationChapterHref } from "@/lib/deliverables/education-tracks";
import { canOpenChapter } from "@/lib/deliverables/implementation-access";
import { deliverableMember } from "@/lib/deliverables/store";
import { standaloneTeamBuyer } from "@/lib/deliverables/team-buyer";
import { teamLessonHeaders, teamLessonPath } from "@/lib/deliverables/team-lesson";

export const dynamic = "force-dynamic";

export async function GET() {
  const buyer = await standaloneTeamBuyer(teamLessonPath);
  const { member, access } = buyer
    ? { member: buyer, access: { allowed: true } }
    : await deliverableMember(teamLessonPath);
  if (!access.allowed || !canOpenChapter(2, member.role)) {
    redirect(implementationChapterHref(2));
  }

  const lesson = await readFile(join(process.cwd(), "content/learning/equipe-ia.html"), "utf8");
  return new Response(await withActionModel(lesson), {
    headers: { ...teamLessonHeaders, "Content-Type": "text/html; charset=utf-8" },
  });
}
