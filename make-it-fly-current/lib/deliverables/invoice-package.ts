import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Only these exact bytes may serve HTML or scripts on the site's origin.
// The ZIP is stored outside public/ and is never extracted or served as a whole.
export const PACKAGE_SIZE = 8580525;
const digest = "7d8c0a746d15dddeaa6c6026cd60c09cc03b455dc1420c5201bddb75c02c400b";
const directory = join(process.cwd(), "invoice-lesson");
const filename = join(directory, "aula.zip");

function approved(data: Buffer) {
  return data.length === PACKAGE_SIZE && createHash("sha256").update(data).digest("hex") === digest;
}

// Index only the reviewed ZIP_STORED package, after verification. All paths
// are in-memory map keys. Request parameters never become filesystem paths.
function indexPackage(data: Buffer) {
  if (!approved(data)) return null;
  const entries = new Map<string, Buffer>();
  let offset = 0;
  while (data.readUInt32LE(offset) === 0x04034b50) {
    if (data.readUInt16LE(offset + 6) !== 0 || data.readUInt16LE(offset + 8) !== 0) return null;
    const size = data.readUInt32LE(offset + 18);
    const nameEnd = offset + 30 + data.readUInt16LE(offset + 26);
    const name = data.toString("utf8", offset + 30, nameEnd);
    const start = nameEnd + data.readUInt16LE(offset + 28);
    entries.set(name, data.subarray(start, start + size));
    offset = start + size;
  }
  return entries.has("index.html") ? entries : null;
}

let cached: { stamp: string; entries: Map<string, Buffer> } | undefined;

async function currentPackage() {
  try {
    const file = await stat(filename, { bigint: true });
    if (!file.isFile() || file.size !== BigInt(PACKAGE_SIZE)) return null;
    const stamp = [file.ino, file.ctimeNs, file.mtimeNs].join("-");
    if (cached?.stamp === stamp) return cached.entries;
    const entries = indexPackage(await readFile(filename));
    if (entries) cached = { stamp, entries };
    return entries;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("Falha ao consultar o pacote privado da trilha.");
    }
    return null;
  }
}

export async function invoicePublished() {
  return Boolean(await currentPackage());
}

export async function invoiceAsset(key: string) {
  return (await currentPackage())?.get(key);
}

export async function publishInvoice(data: Buffer) {
  if (!indexPackage(data)) return false;
  const temp = join(directory, randomUUID() + ".tmp");
  try {
    await writeFile(temp, data, { flag: "wx", mode: 0o600 });
    await rename(temp, filename);
    cached = undefined;
    return true;
  } finally {
    await unlink(temp).catch(() => {});
  }
}

export async function unpublishInvoice() {
  try {
    await unlink(filename);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  cached = undefined;
}
