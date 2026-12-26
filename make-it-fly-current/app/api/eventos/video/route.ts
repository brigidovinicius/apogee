import { OUT_OF_OFFICE } from "@/lib/eventos/catalogo";
import { officeVideoResponse } from "@/lib/eventos/videos";
import { albumError, albumMember, albumWorker, readAlbum, requestAlbum, streamAlbumFile } from "@/lib/eventos/fotos";

export async function GET(request: Request) {
  const config = requestAlbum(request);
  if (!config) return albumError("not_found", 404);
  try {
    if (!await albumMember(request.headers, config)) return albumError("forbidden", 403);
    const params = new URL(request.url).searchParams;
    if (config.slug === OUT_OF_OFFICE.slug) {
      const clips = params.getAll("video");
      const downloads = params.getAll("baixar");
      if (clips.length !== 1 || downloads.length > 1 || (downloads.length && downloads[0] !== "1")) {
        return albumError("not_found", 404);
      }
      if (!await readAlbum(config, false)) return albumError("not_found", 404);
      return await officeVideoResponse(request, clips[0], downloads[0] === "1");
    }
    if (params.has("video") || params.has("baixar")) return albumError("not_found", 404);
    const response = await albumWorker(config, "/video", undefined, 10 * 60 * 1000);
    return await streamAlbumFile(response, "video/mp4", "workshop-codex-community-florianopolis.mp4");
  } catch {
    return albumError("unavailable", 503);
  }
}
