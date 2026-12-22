import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { bundledModel } from "./lib/bundled-model";
import { copy } from "./lib/format";
import { publicModelSchema } from "./lib/schemas";
import { StaffApp } from "./staff/StaffApp";
import { catalog, model } from "./test/fixtures";
import contentModel from "../public/scango-model.json";

const freshTitle = "Fresh welcome from the server";
const fetchMock = vi.fn<typeof fetch>();
let modelResponse: () => Promise<Response> | Response;
let catalogResponse: () => Promise<Response> | Response;

const json = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
const freshModel = () => ({ ...model, messages: { ...model.messages, welcomeTitle: freshTitle } });

function useDescriptionMeta() {
  document.querySelector('meta[name="description"]')?.remove();
  const description = document.createElement("meta");
  description.name = "description";
  document.head.append(description);
}

beforeEach(() => {
  fetchMock.mockReset();
  modelResponse = () => json(freshModel());
  catalogResponse = () => json({ data: catalog });
  fetchMock.mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/scango-model.json")) return modelResponse();
    if (url.endsWith("/catalog")) return catalogResponse();
    return json({ error: { code: "NOT_FOUND" } }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  useDescriptionMeta();
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("bundled last-known-valid content model", () => {
  it("is the shipped model and passes the same schema as a fetched one", () => {
    expect(publicModelSchema.safeParse(bundledModel).success).toBe(true);
    expect(bundledModel).toEqual(publicModelSchema.parse(contentModel));
  });
});

describe("content model failure", () => {
  const failures: Array<[string, () => Promise<Response> | Response]> = [
    ["a 500 response", () => new Response("boom", { status: 500 })],
    ["invalid JSON", () => new Response("{not json", { status: 200 })],
    ["a schema violation", () => json({ version: 1, appId: "scango" })],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
  ];

  it.each(failures)("renders from the bundle with a polite banner after %s", async (_name, failure) => {
    modelResponse = failure;
    render(<App />);

    expect(await screen.findByRole("heading", { name: copy(model, "welcomeTitle") })).toBeVisible();
    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent(copy(model, "contentFallbackNotice"));
    expect(banner).toHaveAttribute("aria-live", "polite");
    expect(within(banner).getByRole("button", { name: copy(model, "contentFallbackRetry") })).toBeEnabled();
    expect(document.body).not.toHaveTextContent("The kiosk content model");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each(failures)("renders the attendant console from the bundle after %s", async (_name, failure) => {
    modelResponse = failure;
    render(<StaffApp />);

    expect(await screen.findByRole("heading", { name: copy(bundledModel, "staffConsoleTitle") })).toBeVisible();
    expect(screen.getByRole("button", { name: copy(bundledModel, "staffSignIn") })).toBeEnabled();
    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent(copy(bundledModel, "contentFallbackNotice"));
    expect(banner).toHaveAttribute("aria-live", "polite");
    expect(within(banner).getByRole("button", { name: copy(bundledModel, "contentFallbackRetry") })).toBeEnabled();
    expect(document.body).not.toHaveTextContent(/The kiosk content model|The attendant console could not start/);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the attendant console available through a failed retry and uses fresh text on success", async () => {
    const retryLabel = copy(bundledModel, "contentFallbackRetry");
    const notice = copy(bundledModel, "contentFallbackNotice");
    const freshStaffTitle = "Fresh attendant console";
    let modelRequests = 0;
    modelResponse = () => {
      modelRequests += 1;
      if (modelRequests < 3) return new Response("boom", { status: 500 });
      return json({ ...model, messages: { ...model.messages, staffConsoleTitle: freshStaffTitle } });
    };
    render(<StaffApp />);

    await screen.findByRole("heading", { name: copy(bundledModel, "staffConsoleTitle") });
    fireEvent.click(screen.getByRole("button", { name: retryLabel }));
    await waitFor(() => expect(modelRequests).toBe(2));
    expect(screen.getByText(notice)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: retryLabel }));
    expect(await screen.findByRole("heading", { name: freshStaffTitle })).toBeVisible();
    expect(screen.queryByText(notice)).toBeNull();
    expect(document.title).toBe(`${freshStaffTitle} · ${model.data.app.name}`);
  });

  it("swaps in the fresh model and removes the banner when Retry succeeds", async () => {
    modelResponse = () => new Response("boom", { status: 500 });
    render(<App />);
    await screen.findByRole("heading", { name: copy(model, "welcomeTitle") });

    modelResponse = () => json(freshModel());
    fireEvent.click(screen.getByRole("button", { name: copy(model, "contentFallbackRetry") }));

    expect(await screen.findByRole("heading", { name: freshTitle })).toBeVisible();
    await waitFor(() => expect(screen.queryByText(copy(model, "contentFallbackNotice"))).toBeNull());
  });

  it("keeps the banner and the bundled content when Retry fails again", async () => {
    modelResponse = () => new Response("boom", { status: 500 });
    render(<App />);
    await screen.findByRole("heading", { name: copy(model, "welcomeTitle") });

    fireEvent.click(screen.getByRole("button", { name: copy(model, "contentFallbackRetry") }));

    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("model.json")).length).toBe(2),
    );
    expect(screen.getByRole("heading", { name: copy(model, "welcomeTitle") })).toBeVisible();
    expect(screen.getByText(copy(model, "contentFallbackNotice"))).toBeVisible();
  });

  it("keeps the existing catalog failure handling after a good model", async () => {
    catalogResponse = () => json({ error: { code: "SERVER_ERROR" } }, 500);
    render(<App />);

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((alert) => alert.textContent?.includes(copy(model, "errorGeneric")))).toBe(true);
    expect(screen.queryByText(copy(model, "contentFallbackNotice"))).toBeNull();
  });
});
