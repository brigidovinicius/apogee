import "server-only";
import { createReadStream } from "node:fs";
import { lstat } from "node:fs/promises";
import { Readable } from "node:stream";
import { videoRange } from "@/lib/deliverables/private-media";
import { albumError, PRIVATE } from "./fotos";

const videos = [
  { slug: "legendado", title: "Out of Office V1 Com Legenda", duration: "1:08", bytes: 375830844 },
  { slug: "sem-legenda", title: "Out of Office V2 Sem legenda", duration: "1:08", bytes: 379973503 },
  { slug: "compilado", title: "Out of Office Compilado", duration: "1:26", bytes: 586587847 },
  { slug: "sunset-party", title: "Out of Office Sunset Party", duration: "0:37", bytes: 207572113 },
];

type Video = typeof videos[number];

function file(video: Video) {
  return `/run/apogee/out-of-office/${video.slug}.mp4`;
}

async function available(video: Video) {
  const info = await lstat(file(video)).catch(() => null);
  return info?.isFile() && info.size === video.bytes;
}

export async function officeVideos() {
  const ready = await Promise.all(videos.map(available));
  return videos.filter((_, index) => ready[index]);
}

export async function officeVideoResponse(request: Request, slug: string, download: boolean) {
  const video = videos.find(item => item.slug === slug);
  if (!video || !await available(video)) return albumError("not_found", 404);
  const { bytes } = video;
  const headers = new Headers({
    ...PRIVATE, "Content-Type": "video/mp4", "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${video.title}.mp4"`,
  });
  const range = request.headers.get("range");
  const bounds = range === null ? { start: 0, end: bytes - 1 } : videoRange(range, bytes);
  if (!bounds) {
    headers.set("Content-Range", `bytes */${bytes}`);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = bounds;
  if (range !== null) headers.set("Content-Range", `bytes ${start}-${end}/${bytes}`);
  headers.set("Content-Length", String(end - start + 1));
  const body = request.method === "HEAD" ? null : Readable.toWeb(
    createReadStream(file(video), { start, end, signal: request.signal }),
    { strategy: { highWaterMark: 2 } },
  ) as ReadableStream<Uint8Array>;
  return new Response(body, { status: range === null ? 200 : 206, headers });
}
