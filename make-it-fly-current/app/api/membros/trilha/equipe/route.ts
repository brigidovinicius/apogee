import { z } from "zod";
import { getMemberFromHeaders } from "@/lib/members/dal";
import { applicationOrigin } from "@/lib/members/mail";
import { consumeRateLimit } from "@/lib/members/rate-limit";
import { readRequestBody, RequestBodyError } from "@/lib/request-body";
import { saveTeamProgress } from "@/lib/deliverables/team-progress-store";
import { areas } from "@/app/membros/trilha/implementacao/agents";
import { levels } from "@/app/membros/trilha/implementacao/practice";

const areaNames = areas.map(area => area.name);
const agentNames = areas.flatMap(area => area.agents.map(agent => agent.name));
const practices = levels.flatMap(group => group.steps.map((_, index) => group.code + (index + 1)));
const exercise = [
  z.object({ demo: z.string().regex(/^[0-5](?::(?:review|ready))?$/).optional() }).strict(),
  z.object({
    review: z.string().regex(/^[012]{0,3}$/).refine(value => new Set(value).size === value.length).optional(),
    "review:practice": z.enum(["", ...practices]).optional(),
    level: z.enum(["", "B", "I", "A"]).optional(),
  }).strict(),
  z.object({
    "catalogue:area": z.enum(["", ...areaNames]).optional(),
    "catalogue:selected": z.enum(["", ...agentNames]).optional(),
  }).strict(),
];
const moduleProgress = z.object({
  module: z.number().int().min(1).max(3),
  position: z.number().int().min(0).max(950),
  reached: z.number().int().min(0).max(95),
  completed: z.boolean().optional(),
  touched: z.number().int().positive(),
  exercises: z.record(z.string(), z.string()),
}).strict().refine(data => exercise[data.module - 1]?.safeParse(data.exercises).success);

const setupProgress = z.object({
  module: z.number().int().min(1).max(3),
  setup: z.object({
    step: z.number().int().min(0).max(2),
    checks: z.array(z.boolean()).length(3),
  }).strict(),
  touched: z.number().int().positive(),
}).strict();

const progress = z.union([moduleProgress, setupProgress, z.object({
  presentation: z.object({
    position: z.number().int().min(0).max(1000),
    completed: z.boolean(),
  }).strict(),
  touched: z.number().int().positive(),
}).strict()]);

const result = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== applicationOrigin() || request.headers.get("sec-fetch-site") === "cross-site") return result(403);
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return result(415);
    const member = await getMemberFromHeaders(request.headers);
    if (!member) return result(401);
    // An open tab may belong to someone who has since signed out on a shared computer.
    if (request.headers.get("x-apogee-member") !== member.id) return result(403);
    if (!await consumeRateLimit("team-progress:" + member.id, 100, 60)) return result(429);
    const parsed = progress.safeParse(JSON.parse((await readRequestBody(request, 2048)).toString("utf8")));
    if (!parsed.success || parsed.data.touched > Date.now() + 60000) return result(400);
    return result(await saveTeamProgress(member.id, parsed.data) ? 204 : 403);
  } catch (error) {
    if (error instanceof RequestBodyError) return result(error.status);
    return result(error instanceof SyntaxError ? 400 : 503);
  }
}
