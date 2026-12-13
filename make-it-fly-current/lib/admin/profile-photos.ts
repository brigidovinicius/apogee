import "server-only";
import { albumConfig, albumIdentity, albumWorker, canAccessAlbum, PHOTO_ID } from "@/lib/eventos/fotos";
import { requireAdmin } from "./access";
import { openProfile } from "./profile-access";

export async function photoTotals() {
  await requireAdmin("/admin/usuarios/perfis");
  const config = albumConfig();
  if (!config) return null;
  try {
    const response = await albumWorker(config, "/admin/summary", {}, 4000);
    if (!response.ok) return null;
    const data: { accounts:number; photos:number; saves:number } = await response.json();
    return [data.accounts, data.photos, data.saves].every(Number.isSafeInteger) ? data : null;
  } catch { return null; }
}

export async function memberPhotos(id: string) {
  const account = await openProfile(id, "album");
  if (!account?.allowed) return { account, state:"restricted" } as const;
  const config = albumConfig();
  if (!config || !canAccessAlbum(id,config)) return { account, state:"unavailable" } as const;
  try {
    const response = await albumWorker(config,"/admin/saved",{headers:albumIdentity(config,id)},5000);
    if (!response.ok) return { account, state:"unavailable" } as const;
    const {items}: {items: {id:string; saved:number}[]} = await response.json();
    if (!Array.isArray(items) || items.length > 400 || items.some(p => !PHOTO_ID.test(p.id) || !Number.isSafeInteger(p.saved))) {
      return { account, state:"unavailable" } as const;
    }
    return {account,state:"ready", items:items.map(p => ({saved:p.saved,id:account.images ? p.id : null}))} as const;
  } catch { return {account,state:"unavailable"} as const; }
}
