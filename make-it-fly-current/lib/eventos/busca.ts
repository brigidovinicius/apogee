import "server-only";
import { OUT_OF_OFFICE, type PhotoSearch } from "./catalogo";
import { PHOTO_ID, albumConfig, albumIdentity, albumWorker, canAccessAlbum } from "./fotos";

export function parseSearch(value: unknown): PhotoSearch {
  if (!value || typeof value !== "object") throw new Error("Busca inválida");
  const { ticket, state, processed, total, found, added, unread, updated, issue } = value as Record<string, unknown>;
  if (state === "idle") return { state };
  const validCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 400;
  if ((state !== "queued" && state !== "processing" && state !== "ready" && state !== "failed") ||
      typeof ticket !== "string" || !PHOTO_ID.test(ticket) || typeof unread !== "boolean" ||
      typeof updated !== "number" || !Number.isSafeInteger(updated) || updated <= 0 ||
      !validCount(processed) || !validCount(total) || !validCount(found) || !validCount(added) ||
      processed > total || found > processed || added > found || (state === "ready" && processed !== total)) {
    throw new Error("Busca inválida");
  }
  const search: PhotoSearch = { ticket, state, processed, total, found, added, unread, updated };
  if (state === "failed" && (issue === "no_face" || issue === "multiple_faces" || issue === "invalid_image")) {
    search.issue = issue;
  }
  return search;
}

export async function officeSearch(memberId: string, seen?: string): Promise<PhotoSearch> {
  const config = albumConfig(OUT_OF_OFFICE.slug);
  if (!config?.selfie || !canAccessAlbum(memberId, config)) return { state: "idle" };
  const response = await albumWorker(config, "/search", {
    method: seen ? "PATCH" : "GET",
    headers: { ...albumIdentity(config, memberId), ...(seen ? { "X-Album-Ticket": seen } : {}) },
  }, 2500);
  if (!response.ok) throw new Error("Busca indisponível");
  return parseSearch(await response.json());
}
