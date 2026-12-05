import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { readCachedGuideEditorial, readGuideEditorial, readGuidePrompts, type GuideEditorial } from "./spacesheep-guide-editorial";
import { guideStylesheetPaths, readCachedGuideLayout, readGuideLayout, type GuideLayout } from "./spacesheep-guide-layout";

const space = encodeURIComponent("@brigido254/do-primeiro-prompt-ao-primeiro-deploy");
const api = `https://spacesheep.dev/v1/spaces/${space}`;
const refreshInterval = 5 * 60_000;
const maxResponseBytes = 350_000;

type Snapshot = { version: string; editorial: Partial<GuideEditorial>; layout?: GuideLayout; format?: 2 };
type ApiFile = { file?: { path?: unknown; content?: unknown }; version?: unknown; next_offset?: unknown };
type ApiVersions = { versions?: { id?: unknown }[] };

const isVersion = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(value);

async function jsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(`http_${response.status}`);
  const stream = response.body?.getReader();
  if (!stream) throw new Error("empty_response");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let json = "";
  try {
    while (true) {
      const { done, value } = await stream.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxResponseBytes) {
        await stream.cancel();
        throw new Error("response_too_large");
      }
      json += decoder.decode(value, { stream: true });
    }
    return JSON.parse(json + decoder.decode()) as T;
  } finally {
    stream.releaseLock();
  }
}

async function readSnapshot(path: string): Promise<Snapshot | undefined> {
  try {
    const snapshot = JSON.parse(await readFile(path, "utf8")) as Partial<Snapshot>;
    if (isVersion(snapshot.version)) {
      const layout = readCachedGuideLayout(snapshot.layout);
      return {
        version: snapshot.version,
        editorial: readCachedGuideEditorial(snapshot.editorial, Boolean(layout)),
        layout,
        format: snapshot.format === 2 ? 2 : undefined,
      };
    }
  } catch {}
}

async function writeSnapshot(path: string, snapshot: Snapshot) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  try {
    await writeFile(temporary, JSON.stringify(snapshot), { mode: 0o600, flag: "wx" });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

/** One refresh per interval across concurrent requests, with a persisted last good version. */
export function createSpacesheepGuideSync({
  cachePath,
  fetcher = fetch,
  now = Date.now,
  warn = (code: string) => console.warn(`[trilha-spacesheep] ${code}`),
}: {
  cachePath: string;
  fetcher?: typeof fetch;
  now?: () => number;
  warn?: (code: string) => void;
}) {
  let snapshot: Snapshot | undefined;
  let refreshAt = 0;
  let pending: Promise<void> | undefined;

  async function fetchVersionFile(path: string, version: string, options: RequestInit) {
    let content = "";
    let offset = 0;
    const filePath = path.split("/").map(encodeURIComponent).join("/");
    for (let part = 0; part < 4; part++) {
      const file: ApiFile = await jsonResponse(await fetcher(`${api}/files/${filePath}?version=${encodeURIComponent(version)}&offset=${offset}`, options));
      const pinnedVersion: unknown = typeof file.version === "object" && file.version
        ? (file.version as { id?: unknown }).id : file.version;
      if (pinnedVersion !== version || file.file?.path !== path || typeof file.file.content !== "string") {
        throw new Error("invalid_file");
      }
      content += file.file.content;
      if (content.length > 240_000) throw new Error("document_too_large");
      const rawOffset = file.next_offset;
      const next = typeof rawOffset === "string" && /^\d{1,9}$/.test(rawOffset) ? Number(rawOffset) : rawOffset;
      if (next == null || next === false || next === 0) return content;
      if (typeof next !== "number" || !Number.isSafeInteger(next) || next <= offset) throw new Error("invalid_pagination");
      offset = next;
    }
    throw new Error("document_too_large");
  }

  async function refresh(key: string) {
    snapshot ??= await readSnapshot(cachePath);
    const options: RequestInit = {
      headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4_000),
    };
    try {
      const latest = await jsonResponse<ApiVersions>(await fetcher(`${api}/versions?limit=1`, options));
      const version = latest.versions?.[0]?.id;
      if (!isVersion(version)) throw new Error("invalid_version");
      if (version === snapshot?.version && snapshot.format === 2) return;

      const source = await fetchVersionFile("index.html", version, options);
      const stylesheets = new Map(await Promise.all(guideStylesheetPaths(source).map(async path =>
        [path, await fetchVersionFile(path, version, options)] as const)));
      const layout = readGuideLayout(source, stylesheets);
      if (snapshot?.layout && !layout) throw new Error("invalid_layout");
      const editorial = layout ? readGuidePrompts(source) : readGuideEditorial(source);
      const candidate: Snapshot = { version, editorial, layout, format: 2 };
      await writeSnapshot(cachePath, candidate);
      snapshot = candidate;
    } catch (error) {
      // Do not log the upstream body, user content, secret, URL or filesystem errors.
      const message = error instanceof Error ? error.message : "";
      const code = /^(?:http_\d{3}|invalid_(?:file|version|pagination|block|layout)|missing_or_duplicate_block|missing_block_content|unsupported_element|unapproved_link|document_too_large|response_too_large)$/.test(message)
        ? message : "refresh_failed";
      warn(code);
    }
  }

  return async (key: string | undefined) => {
    if (!key) return undefined;
    if (pending) await pending;
    else if (now() >= refreshAt) {
      pending = refresh(key).finally(() => {
        refreshAt = now() + refreshInterval;
        pending = undefined;
      });
      await pending;
    }
    return snapshot;
  };
}

const guideSync = createSpacesheepGuideSync({ cachePath: join(process.cwd(), ".next/cache/apogee/first-deploy-editorial.json") });
export const getSpacesheepGuideSnapshot = () => guideSync(process.env.APOGEE_SPACESHEEP_API_KEY?.trim());
