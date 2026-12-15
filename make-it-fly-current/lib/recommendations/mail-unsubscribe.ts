import "server-only";
import { getSql } from "@/lib/members/db";

export function isUnsubscribeToken(token: string | null): token is string {
  return token !== null && /^[0-9a-f]{64}$/.test(token);
}

export function unsubscribeUrl(origin: string, token: string) {
  if (!isUnsubscribeToken(token)) throw new Error("Inscrição de e-mail inválida.");
  return new URL(`/recomendacoes/cancelar?token=${token}`, origin).href;
}

// This capability can only disable recommendation email. The same preference row is
// locked before dispatch, so a completed unsubscribe also wins against pending retries.
export async function unsubscribeRecommendations(token: string) {
  if (!isUnsubscribeToken(token)) return false;
  return getSql().begin(async tx => {
    const [preference] = await tx<{ user_id: string }[]>`
      update radar_preference set email_option='off', email_enabled_at=null, email_sources='{}'
      where unsubscribe_token=${token} returning user_id
    `;
    if (!preference) return false;
    await tx`update radar_preference_delivery set subject='', body=''
      where user_id=${preference.user_id} and sent_at is null and body <> ''`;
    return true;
  });
}
