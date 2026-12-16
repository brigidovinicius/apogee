import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { link, mkdir, readFile, readdir, statfs, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { AI_TEAM_SLUG } from "@/content/products";
import { maxBytes, maxMaterials, partSize, lessonFiles, type Library, type Media } from "./catalog";

const base = join(process.cwd(), "course-library", AI_TEAM_SLUG);
const root = join(base, "catalog");
const uid = z.uuid();
const size = z.number().int().positive();
const name = z.string().trim().min(1).max(150).regex(/^[^/\\\p{C}]+$/u);
const info = z.object({
  ext: z.enum(["mp4","vtt","txt","csv","pdf"]), name, size, id: uid,
}).refine(f => f.size <= maxBytes[f.ext] && f.name.toLowerCase().endsWith("." + f.ext));
const slot = z.object({ module: size.max(99), position: size.max(999), title: name, ready: z.boolean(), track: z.boolean().optional() });
const material = (file: Media) => ["pdf","csv","txt"].includes(file.ext);
const lesson = slot.extend({
  id: uid, video: info.refine(f => f.ext === "mp4"), captions: info.refine(f => f.ext === "vtt").optional(),
  materials: z.array(info.refine(material)).max(maxMaterials),
});
const revision = z.number().int().nonnegative();
const catalog = z.object({ revision, lessons: z.array(lesson).max(500) });
const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("start"), name, size, ext: z.string() }),
  slot.extend({ op: z.literal("save"), revision, id: uid.optional(), video: uid, captions: uid.optional(), materials: z.array(uid).max(maxMaterials) }),
  z.object({ op: z.literal("hide"), revision, id: uid }),
]);

export class LibraryError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";
const invalid = () => new LibraryError(422, "Arquivo inválido ou incompleto. Confira o formato e envie novamente.");
const conflict = () => new LibraryError(409, "A lista de aulas mudou. Atualize a página antes de salvar.");
const folder = (id: string) => join(base, uid.parse(id));
const block = (id: string, index: number) => join(folder(id), String(index));
const digest = (data: Buffer) => createHash("sha256").update(data).digest("hex");

// Create-only publication. Concurrent writers cannot overwrite an existing part or revision.
async function createOnce(directory: string, destination: string, data: Buffer | string) {
  const temp = join(directory, randomUUID() + ".tmp");
  await writeFile(temp, data, { flag: "wx", mode: 0o600, flush: true });
  try {
    await link(temp, destination);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    return false;
  } finally { await unlink(temp); }
}

export async function library(): Promise<Library> {
  let entries;
  try { entries = await readdir(root); }
  catch (e) { if (missing(e)) return { revision: 0, lessons: [] }; throw e; }
  const current = entries.reduce((n, item) => /^\d+\.json$/.test(item) ? Math.max(n,parseInt(item,10)) : n,0);
  if (!current) return { revision: 0, lessons: [] };
  const data = catalog.parse(JSON.parse(await readFile(join(root,current + ".json"),"utf8")));
  if (data.revision !== current) throw conflict();
  return data;
}

async function space(bytes: number) {
  const fs = await statfs(base);
  // Leave room for the site and database on the shared VPS.
  const reserve = process.env.APOGEE_LOCAL_PREVIEW === "1" ? 128 * 1024 ** 2 : 5 * 1024 ** 3;
  if (fs.bavail * fs.bsize < bytes + reserve) {
    throw new LibraryError(507, "Espaço insuficiente para salvar este arquivo com segurança.");
  }
}

async function upload(id: string, owner: string) {
  const ticket = JSON.parse(await readFile(join(folder(id),"upload.json"),"utf8").catch(e => {
    if (missing(e)) throw invalid();
    throw e;
  }));
  if (ticket.owner !== owner || ticket.media.id !== id || Date.now() > ticket.expires) throw invalid();
  return info.parse(ticket.media);
}

export async function savePart(owner: string, id: string, index: number, sha: string, data: Buffer) {
  const file = await upload(id,owner);
  if (!Number.isSafeInteger(index) || index < 0 || !data.length ||
      data.length !== Math.min(partSize, file.size - index * partSize) || digest(data) !== sha) throw invalid();
  await space(data.length);
  const path = block(id,index);
  if (!await createOnce(folder(id),path,data) && digest(await readFile(path)) !== sha) throw conflict();
}

// The student receives only bytes of an asset in the current manifest. No path comes from the URL.
export async function readPart(file: Media, index: number) {
  const data = await readFile(block(file.id,index));
  if (data.length !== Math.min(partSize,file.size - index*partSize)) throw invalid();
  return data;
}

async function checkVideo(file: Media) {
  let offset = 0, meta = false, media = false;
  let cached = -1, chunk: Buffer = Buffer.alloc(0);
  // Inspect MP4 box headers without loading the video into memory.
  for (let i=0; offset < file.size && i < 4096; i++) {
    const n = Math.floor(offset / partSize);
    const start = offset % partSize;
    if (n !== cached) { chunk = await readPart(file,n); cached = n; }
    let header = chunk.subarray(start,start+16);
    if (header.length < 16 && (n+1)*partSize < file.size) {
      header = Buffer.concat([header,(await readPart(file,n+1)).subarray(0,16-header.length)]);
    }
    if (header.length < 8) throw invalid();
    const kind = header.toString("latin1",4,8);
    if (i === 0 && kind !== "ftyp") throw invalid();
    let length = header.readUInt32BE();
    if (length === 1) {
      if (header.length < 16 || header.readUInt32BE(8) !== 0) throw invalid();
      length = header.readUInt32BE(12);
      if (length < 16) throw invalid();
    } else if (!length) length = file.size - offset;
    if (length < 8 || length > file.size-offset) throw invalid();
    if (kind === "moov" && length > 16) meta = true;
    if (kind === "mdat" && length > 16) media = true;
    offset += length;
  }
  if (!meta || !media || offset !== file.size) throw invalid();
}

async function complete(owner: string, id: string): Promise<Media> {
  const file = await upload(id,owner);
  const names = new Set(await readdir(folder(file.id)));
  for (let i=0; i<Math.ceil(file.size / partSize); i++) if (!names.has(String(i))) throw invalid();
  if (file.ext === "mp4") await checkVideo(file);
  else {
    const head = await readPart(file,0);
    if (file.ext === "pdf") {
      if (head.toString("latin1",0,5) !== "%PDF-") throw invalid();
    } else {
      if (head.includes(0)) throw invalid();
      if (file.ext === "vtt" && !/^WEBVTT(?:[ \t].*)?\r?\n/.test(head.toString("utf8").replace(/^\uFEFF/,""))) throw invalid();
    }
  }
  return file;
}

export async function manage(owner: string, input: unknown) {
  const data = action.parse(input);
  if (data.op === "start") {
    const file = info.parse({ ...data, id: randomUUID() });
    await mkdir(base,{ recursive:true, mode:0o700 });
    await space(file.size);
    await mkdir(folder(file.id),{ mode:0o700 });
    await writeFile(join(folder(file.id),"upload.json"),JSON.stringify({
      media:file, owner, expires:Date.now()+24*60*60*1000,
    }),{flag:"wx",mode:0o600});
    return { id:file.id };
  }
  const current = await library();
  const previous = current.lessons.find(l => l.id === data.id);
  if (data.revision !== current.revision || (data.id && !previous)) throw conflict();
  if (data.op === "hide") {
    if (!previous) throw conflict();
    previous.ready = false;
  } else {
    if (current.lessons.some(l => l.id !== data.id && l.module === data.module && l.position === data.position)) {
      throw new LibraryError(409,"Esse número de aula já existe no módulo. Escolha outro.");
    }
    if (data.track && data.module > 3) {
      throw new LibraryError(422, "Selecione um módulo de 1 a 3 para incluir a aula na trilha.");
    }
    const old = previous ? lessonFiles(previous) : [];
    const resolve = (id: string) => old.find(f => f.id === id) ?? complete(owner,id);
    const next = lesson.parse({
      ...data, id:data.id ?? randomUUID(), video:await resolve(data.video),
      captions:data.captions ? await resolve(data.captions) : undefined,
      materials:await Promise.all(data.materials.map(resolve)),
    });
    current.lessons = current.lessons.filter(l => l.id !== next.id);
    current.lessons.push(next);
    current.lessons.sort((a,b) => a.module-b.module || a.position-b.position);
  }
  current.revision++;
  const ids = current.lessons.flatMap(lessonFiles).map(f => f.id);
  if (ids.length !== new Set(ids).size) throw invalid();
  await mkdir(root,{recursive:true,mode:0o700});
  if (!await createOnce(root,join(root,current.revision+".json"),JSON.stringify(catalog.parse(current)))) throw conflict();
  return { revision:current.revision };
}
