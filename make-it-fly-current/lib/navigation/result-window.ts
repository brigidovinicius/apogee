export const BATCH = 24;

export function batchNumber(value: unknown) {
  return typeof value === "string" && /^[1-9]\d{0,3}$/.test(value) ? Number(value) : 1;
}

/** Count only after filtering. A batch is a URL state, never a database offset. */
export function resultWindow<T>(items: readonly T[], value: unknown, featured = 0) {
  const batch = batchNumber(value);
  const end = Math.max(0, batch * BATCH - featured);
  return { rows: items.slice(0, end), firstNew: items[end], batch };
}

export function nextBatchHref(listHref: string, batch: number, id: string) {
  const [path, query] = listHref.split("?", 2);
  const params = new URLSearchParams(query);
  params.set("lote", String(batch + 1));
  return path + "?" + params + "#" + encodeURIComponent(id);
}
