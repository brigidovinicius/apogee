import { afterEach, expect, it, vi } from "vitest";
import { readActionModel } from "@/lib/action-model";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("reads the current site selection afresh without forwarding a session", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APOGEE_SITE_PORT", "3999");
  for (const model of ["C", "A", "B", "C"]) {
    request.mockResolvedValueOnce(Response.json({ model }));
    expect(await readActionModel()).toBe(model);
    expect(request).toHaveBeenLastCalledWith("http://apogee-site-web-1:3000/api/design/botoes", {
      cache: "no-store", credentials: "omit", redirect: "error", signal: expect.any(AbortSignal),
    });
  }
  expect(request).toHaveBeenCalledTimes(4);
});

it("only accepts Apogee models and recovers after invalid responses and outages", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  for (const response of [
    Response.json({ model: "A" }, { status: 503 }),
    Response.json({ model: "other" }), Response.json({ model: ["A"] }),
    Response.json({}), new Response("<html>login</html>"),
  ]) {
    request.mockResolvedValueOnce(response);
    expect(await readActionModel()).toBe("C");
  }
  request.mockRejectedValueOnce(new Error("timeout"));
  expect(await readActionModel()).toBe("C");
  request.mockResolvedValueOnce(Response.json({ model: "B" }));
  expect(await readActionModel()).toBe("B");
});

it("keeps development isolated from production", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APOGEE_SITE_PORT", "");
  const request = vi.fn().mockResolvedValue(Response.json({ model: "A" }));
  vi.stubGlobal("fetch", request);
  expect(await readActionModel()).toBe("C");
  expect(request).not.toHaveBeenCalled();
  vi.stubEnv("APOGEE_SITE_PORT", "3999");
  expect(await readActionModel()).toBe("A");
  expect(request.mock.calls[0][0]).toBe("http://127.0.0.1:3999/api/design/botoes");
});
