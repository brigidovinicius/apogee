import { createHash } from "node:crypto";

export const guestDeadline = Date.parse("2026-12-19T00:00:00-03:00");

export function eventInvitation(token: string) {
  return /^[A-Za-z0-9_-]{22}$/.test(token) &&
    createHash("sha256").update(token).digest("hex") === "5dec3f829d97cba68454c0464ac452d3abe08433f85d50cb787754e080038402";
}
