import { z } from "zod";
import { acceptInvitation, createInvitation, listInvitations, resendInvitation, revokeInvitation } from "@/lib/members/invitations";
import { invitationActor, invitationBody, invitationFailure, invitationResponse } from "@/lib/members/invitation-http";
import { emailSchema, nameSchema } from "@/lib/members/validation";

import { getMemberFromHeaders } from "@/lib/members/dal";
import { securityRequired } from "@/lib/security/events";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const bodySchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), email: emailSchema, role: z.enum(["member", "admin"]) }),
  z.strictObject({ action: z.literal("resend"), id: z.uuid() }),
  z.strictObject({ action: z.literal("revoke"), id: z.uuid() }),
  z.strictObject({ action: z.literal("accept"), token: z.string().regex(/^[a-f0-9]{64}$/), name: nameSchema }),
]);
export async function GET(request: Request) {
  try {
    const actor = await invitationActor(request);
    if (securityRequired() && (await getMemberFromHeaders(request.headers))?.role !== "admin")
      return invitationResponse({ message:"Confirme sua identidade." },403);
    return invitationResponse({ invitations: await listInvitations(actor) });
  }
  catch (error) { return invitationFailure(error); }
}
export async function POST(request: Request) {
  try {
    const actor = await invitationActor(request);
    const input = bodySchema.parse(await invitationBody(request));
    if (input.action !== "accept" && securityRequired()) {
      const member = await getMemberFromHeaders(request.headers);
      if (member?.id !== actor || member.role !== "admin" || !member.adminProofAt || Date.now()-member.adminProofAt > 300_000)
        return invitationResponse({ message:"Confirme sua identidade novamente." },403);
    }
    switch (input.action) {
      case "create": return invitationResponse(await createInvitation(actor, input.email, input.role));
      case "resend": return invitationResponse(await resendInvitation(actor, input.id));
      case "revoke": return invitationResponse(await revokeInvitation(actor, input.id));
      case "accept": return invitationResponse(await acceptInvitation(actor, input.token, input.name));
    }
  } catch (error) { return invitationFailure(error); }
}
