import { maxBytes, partSize, type Extension } from "@/lib/courses/catalog";

const endpoint = "/api/admin/cursos/arquivos";
export async function send(value: object, part?: { body: Blob; sha: string; path: string }) {
  const response = await fetch(endpoint + (part?.path ?? ""),{
    method:"POST", redirect:"error", credentials:"same-origin",
    headers:part ? { "content-type":"application/octet-stream","x-part-sha256":part.sha } :
      { "content-type":"application/json" },
    body: part?.body ?? JSON.stringify(value),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Não foi possível salvar a aula.");
  return result;
}

export function validateFile(file: File, formats: Extension[]) {
  const ext = file.name.split(".").pop()?.toLowerCase() as Extension;
  if (!formats.includes(ext) || !file.size || file.size > maxBytes[ext]) {
    throw new Error("Confira o formato e o tamanho de "+file.name+".");
  }
  return ext;
}

export async function upload(file: File, progress: (bytes: number) => void): Promise<string> {
  const { id } = await send({op:"start",name:file.name,ext:file.name.split(".").pop()?.toLowerCase(),size:file.size});
  for (let start=0; start<file.size; start+=partSize) {
    const body = file.slice(start,start+partSize);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",await body.arrayBuffer()));
    const sha = Array.from(digest,n => n.toString(16).padStart(2,"0")).join("");
    const path = "?id="+id+"&part="+start/partSize;
    for (let attempt=0; ; attempt++) {
      try { await send({}, {body,sha,path}); break; }
      catch (error) {
        if (attempt === 2 || !(error instanceof TypeError)) throw error;
        await new Promise(resolve => setTimeout(resolve,1000*(attempt+1)));
      }
    }
    progress(body.size);
  }
  return id;
}
