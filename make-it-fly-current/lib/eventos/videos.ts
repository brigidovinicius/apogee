import "server-only";
import { createReadStream } from "node:fs";
import { lstat } from "node:fs/promises";
import { Readable } from "node:stream";
import { videoRange } from "@/lib/deliverables/private-media";
import { albumError, PRIVATE } from "./fotos";

const videos = [
  { slug: "legendado", title: "Out of Office V1 Com Legenda", duration: "1:08", bytes: 375830844, playbackBytes: 16165938 },
  { slug: "sem-legenda", title: "Out of Office V2 Sem legenda", duration: "1:08", bytes: 379973503, playbackBytes: 16394048 },
  { slug: "compilado", title: "Out of Office Compilado", duration: "1:26", bytes: 586587847, playbackBytes: 20959897 },
  { slug: "sunset-party", title: "Out of Office Sunset Party", duration: "0:37", bytes: 207572113, playbackBytes: 9059263 },
];

type Video = typeof videos[number];

function file(video: Video, download: boolean) {
  return `/run/apogee/out-of-office/${video.slug}${download ? "" : "-720p"}.mp4`;
}

async function available(path: string, bytes: number) {
  const info = await lstat(path).catch(() => null);
  return info?.isFile() && info.size === bytes;
}

export async function officeVideos() {
  const ready = await Promise.all(videos.map(video => available(file(video, true), video.bytes)));
  return videos.filter((_, index) => ready[index]);
}

export async function officeVideoResponse(request: Request, slug: string, download: boolean) {
  const video = videos.find(item => item.slug === slug);
  // Removing the original also withdraws its playback copy from the album.
  if (!video || !await available(file(video, true), video.bytes)) return albumError("not_found", 404);
  const path = file(video, download);
  const bytes = download ? video.bytes : video.playbackBytes;
  if (!download && !await available(path, bytes)) return albumError("not_found", 404);
  const headers = new Headers({
    ...PRIVATE, "Content-Type": "video/mp4", "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${video.title}${download ? "" : " 720p"}.mp4"`,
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
    createReadStream(path, { start, end, signal: request.signal }),
    { strategy: { highWaterMark: 2 } },
  ) as ReadableStream<Uint8Array>;
  return new Response(body, { status: range === null ? 200 : 206, headers });
}
