import { beforeEach, expect, it, vi } from "vitest";

const imports = vi.hoisted(() => ({
  parseManualCsv: vi.fn(() => [{ source: { id: "ifpe-cursos-2026" }, candidate: { title: "Curso 1", sourcePageUrl: "https://example.org/curso-1" } },
    { source: { id: "ifpe-cursos-2026" }, candidate: { title: "Curso 2", sourcePageUrl: "https://example.org/curso-2" } }]),
  queueEditorialImport: vi.fn(async () => ({ queued: 1, blocked: 1 })),
}));
vi.mock("@/lib/ingestion/import-csv", () => ({ parseManualCsv: imports.parseManualCsv }));
vi.mock("@/lib/discovery/editorial-intake", () => ({ queueEditorialImport: imports.queueEditorialImport }));

import { POST } from "@/app/api/internal/editorial/import/route";

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it("requires the private admin token before parsing course data", async () => {
  const response = await POST(new Request("https://radar.example/api/internal/editorial/import", {
    method: "POST", body: "private course details",
  }));
  expect(response.status).toBe(401);
  expect(imports.parseManualCsv).not.toHaveBeenCalled();
  expect(imports.queueEditorialImport).not.toHaveBeenCalled();
});

it("sends a verified same-source batch to automatic validation without inventing status", async () => {
  vi.stubEnv("RADAR_ACADEMICO_ADMIN_API_TOKEN", "import-token");
  const response = await POST(new Request("https://radar.example/api/internal/editorial/import", {
    method: "POST", body: "official_source_name,source_page_url\nfixture,https://example.org/",
    headers: { authorization: "Bearer import-token" },
  }));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ received: 2, queued: 1, saved: 1, blocked: 1, published: 0 });
  expect(imports.queueEditorialImport).toHaveBeenCalledExactlyOnceWith("ifpe-cursos-2026", [
    { title: "Curso 1", url: "https://example.org/curso-1" }, { title: "Curso 2", url: "https://example.org/curso-2" },
  ]);
});
