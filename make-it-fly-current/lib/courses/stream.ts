import "server-only";
import { inTeamTrack, lessonFiles, partSize } from "./catalog";
import { library, readPart } from "./library";
import { videoRange } from "@/lib/deliverables/private-media";

const types = {
  mp4: "video/mp4", vtt: "text/vtt; charset=utf-8", pdf: "application/pdf",
  txt: "text/plain; charset=utf-8", csv: "text/csv; charset=utf-8",
};

export async function storedMedia(request: Request, headers: Headers, asset: string, audience: "admin" | "buyer" | "track") {
  const { lessons } = await library();
  const visible = lessons.filter(l => audience === "track" ? inTeamTrack(l) : audience === "admin" || l.ready);
  const file = visible.flatMap(lessonFiles).find(f => f.id === asset);
  if (!file) return new Response(null,{status:404,headers});
  headers.set("Content-Type",types[file.ext]);
  const movie = file.ext === "mp4";
  if (movie) headers.set("Accept-Ranges","bytes");
  else if (file.ext !== "vtt") {
    const name = encodeURIComponent(file.name).replace(/'/g,"%27");
    headers.set("Content-Disposition","attachment; filename=\"material."+file.ext+"\"; filename*=UTF-8''"+name);
  }
  const range = movie ? request.headers.get("range") : null;
  const bounds = range === null ? {start:0,end:file.size-1} : videoRange(range,file.size);
  if (!bounds) {
    headers.set("Content-Range","bytes */"+file.size);
    return new Response(null,{status:416,headers});
  }
  const { start,end } = bounds;
  if (range !== null) headers.set("Content-Range","bytes "+start+"-"+end+"/"+file.size);
  headers.set("Content-Length",String(end-start+1));
  let offset = start;
  const body = request.method === "HEAD" ? null : new ReadableStream<Uint8Array>({
    async pull(controller) {
      const index = Math.floor(offset/partSize);
      const bytes = await readPart(file,index);
      const part = bytes.subarray(offset%partSize, Math.min(bytes.length,end-index*partSize+1));
      controller.enqueue(part);
      offset += part.length;
      if (offset > end) controller.close();
    },
  });
  return new Response(body,{status:range === null ? 200 : 206,headers});
}
