import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { user as users } from "./schema";
import { nameSchema } from "./validation";
import { getAuth } from "./auth";
import { securityRequired } from "@/lib/security/events";
import { verifiedAdmin } from "@/lib/security/grant";
import { isGeneratedGoogleUsername } from "./validation";
import { memberClientIp } from "./client-ip";
import { needsRadarSetup, radarProfileRequiredFor, radarSetupPath } from "./radar-onboarding";

export type CurrentMember = {
  id: string;
  name: string;
  username: string;
  image: string | null;
  role: "member" | "admin";
  adminNeedsVerification?: boolean;
  adminProofAt?: number;
  nameNeedsConfirmation: boolean;
  profileBioMissing: boolean;
  radarProfileRequired: boolean;
  radarPromptSession: string;
};

export async function getMemberFromHeaders(requestHeaders: Headers): Promise<CurrentMember | null> {
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  // Papel/bloqueio vêm da linha atual, nunca de cookie cacheado ou metadados.
  const [user] = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!user || user.blocked) return null;
  const privileged = user.role === "admin";
  const proof = privileged && securityRequired()
    ? await verifiedAdmin({id:user.id,sessionId:session.session.id}).catch(()=>null)
    : undefined;
  return {
    id: user.id,
    name: user.name,
    username: user.username ?? "",
    image: user.image ?? null,
    nameNeedsConfirmation: user.nameNeedsConfirmation || !nameSchema.safeParse(user.name).success,
    profileBioMissing: !user.bio?.trim(),
    radarProfileRequired: radarProfileRequiredFor(user.createdAt),
    radarPromptSession: createHash("sha256").update(session.session?.id ?? user.id).digest("hex").slice(0, 24),
    role: user.role === "admin" && proof !== null ? "admin" : "member",
    ...(privileged && proof === null ? { adminNeedsVerification:true } : {}),
    ...(proof ? {adminProofAt:proof} : {}),
  };
}

// Verificação real da sessão (o proxy.ts faz só a checagem otimista do cookie).
export const getCurrentMember = cache(async (): Promise<CurrentMember | null> => {
  // headers() primeiro: torna a rota dinâmica antes de tocar no banco/segredo.
  return getMemberFromHeaders(await headers());
});

export async function requireSignedInMember(next?: string, { allowRadarSetup = false } = {}): Promise<CurrentMember> {
  const member = await getCurrentMember();
  if (!member) {
    redirect(next ? `/membros/entrar?next=${encodeURIComponent(next)}` : "/membros/entrar");
  }
  if (isGeneratedGoogleUsername(member.username) || member.nameNeedsConfirmation) {
    const destination = next ?? "/membros";
    redirect(`/membros/perfil/configurar?next=${encodeURIComponent(destination)}`);
  }
  if (!allowRadarSetup && await needsRadarSetup(member)) redirect(radarSetupPath(next));
  return member;
}

export const requireMember = requireSignedInMember;

export async function requireAdmin(next?: string): Promise<CurrentMember> {
  const member = await requireMember(next);
  if (member.adminNeedsVerification) redirect("/admin/confirmar");
  if (member.role !== "admin") notFound();
  return member;
}

export async function clientIp(): Promise<string> {
  return memberClientIp(await headers()) ?? "unknown";
}
