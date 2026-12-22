import { afterEach, describe, expect, it, vi } from "vitest";

type WebServer = { url: string; reuseExistingServer: boolean };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loadConfig(environment: Record<string, string>) {
  for (const name of [
    "CI",
    "SCANGO_E2E_FRONTEND_PORT",
    "SCANGO_E2E_BACKEND_PORT",
    "SCANGO_E2E_ISOLATED",
    "SCANGO_E2E_REUSE",
  ]) {
    vi.stubEnv(name, undefined);
  }
  for (const [name, value] of Object.entries(environment)) vi.stubEnv(name, value);
  vi.resetModules();
  const loaded = await import("./playwright.config.ts");
  const config = loaded.default;
  return {
    config,
    servers: (config.webServer ?? []) as WebServer[],
    baseURL: config.use?.baseURL,
  };
}

describe("Playwright E2E isolation", () => {
  it("defaults to the isolated test ports, never the owner's 5111/5112", async () => {
    const { servers, baseURL } = await loadConfig({});

    expect(baseURL).toBe("http://127.0.0.1:5113");
    expect(servers.map((server) => server.url)).toEqual([
      "http://127.0.0.1:5114/api/v1/health",
      "http://127.0.0.1:5113",
    ]);
  });

  it("does not reuse running servers unless SCANGO_E2E_REUSE is true", async () => {
    const { servers } = await loadConfig({});

    expect(servers.map((server) => server.reuseExistingServer)).toEqual([false, false]);
  });

  it("reuses running servers only on an explicit opt-in outside CI", async () => {
    const optIn = await loadConfig({ SCANGO_E2E_REUSE: "true" });
    expect(optIn.servers.map((server) => server.reuseExistingServer)).toEqual([true, true]);

    const inCi = await loadConfig({ SCANGO_E2E_REUSE: "true", CI: "true" });
    expect(inCi.servers.map((server) => server.reuseExistingServer)).toEqual([false, false]);

    const looseValue = await loadConfig({ SCANGO_E2E_REUSE: "1" });
    expect(looseValue.servers.map((server) => server.reuseExistingServer)).toEqual([false, false]);
  });

  it("keeps SCANGO_E2E_ISOLATED working and wins over the reuse opt-in", async () => {
    const { servers } = await loadConfig({ SCANGO_E2E_ISOLATED: "true", SCANGO_E2E_REUSE: "true" });

    expect(servers.map((server) => server.reuseExistingServer)).toEqual([false, false]);
  });

  it("still honours explicit port overrides and rejects equal ports", async () => {
    const { baseURL } = await loadConfig({ SCANGO_E2E_FRONTEND_PORT: "5201", SCANGO_E2E_BACKEND_PORT: "5202" });
    expect(baseURL).toBe("http://127.0.0.1:5201");

    await expect(loadConfig({ SCANGO_E2E_FRONTEND_PORT: "5201", SCANGO_E2E_BACKEND_PORT: "5201" })).rejects.toThrow(
      "different E2E ports",
    );
  });
});
