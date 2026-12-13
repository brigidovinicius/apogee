import { albumConfig, albumError, albumIdentity, albumWorker, canAccessAlbum, PHOTO_ID, streamAlbumFile } from "@/lib/eventos/fotos";
import { openProfile } from "@/lib/admin/profile-access";

export async function GET(request: Request, {params}: {params:Promise<{id:string;photo:string}>}) {
  const { id,photo } = await params;
  if (!PHOTO_ID.test(photo)) return albumError("not_found",404);
  const account = await openProfile(id,"image");
  const config = albumConfig();
  if (!account?.allowed || !config || !canAccessAlbum(id,config)) return albumError("forbidden",403);
  const variant = new URL(request.url).searchParams.get("ampliar") === "1" ? "download" : "thumb";
  try {
    return await streamAlbumFile(await albumWorker(config,`/admin/saved/${photo}/${variant}`,
      {headers:albumIdentity(config,id)}),"image/jpeg");
  } catch { return albumError("unavailable",503); }
}
