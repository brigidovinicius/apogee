export function videoRange(value: string, size: number) {
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!parts || (!parts[1] && !parts[2])) return null;
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
  return start <= end ? { start, end } : null;
}

export function privateMediaResponse(request: Request, headers: Headers, content: Buffer, video: boolean) {
  let status = 200;
  if (video) {
    headers.set("Accept-Ranges", "bytes");
    const range = request.headers.get("range");
    if (range !== null) {
      const size = content.length;
      const bounds = videoRange(range, size);
      if (!bounds) {
        headers.set("Content-Range", "bytes */" + size);
        return new Response(null, { status: 416, headers });
      }
      status = 206;
      headers.set("Content-Range", "bytes " + bounds.start + "-" + bounds.end + "/" + size);
      content = content.subarray(bounds.start, bounds.end + 1);
    }
  }
  headers.set("Content-Length", String(content.length));
  return new Response(request.method === "HEAD" ? null : new Uint8Array(content), { status, headers });
}
