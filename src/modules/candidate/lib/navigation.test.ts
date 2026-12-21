import { afterEach, describe, expect, it, vi } from "vitest";
import { navigateBackWithFallback } from "./navigation";

describe("navigateBackWithFallback", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls router.back() when same-origin history exists", () => {
    const router = { back: vi.fn(), push: vi.fn() } as unknown as Parameters<
      typeof navigateBackWithFallback
    >[0];
    vi.stubGlobal("window", {
      history: { length: 3 },
      location: { origin: "http://localhost:3000" },
    });
    vi.stubGlobal("document", {
      referrer: "http://localhost:3000/dashboard/candidate",
    });

    navigateBackWithFallback(router);

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("falls back to router.push() when opened directly with no prior history", () => {
    const router = { back: vi.fn(), push: vi.fn() } as unknown as Parameters<
      typeof navigateBackWithFallback
    >[0];
    vi.stubGlobal("window", {
      history: { length: 1 },
      location: { origin: "http://localhost:3000" },
    });
    vi.stubGlobal("document", { referrer: "" });

    navigateBackWithFallback(router, "/dashboard/candidate/profile");

    expect(router.push).toHaveBeenCalledWith("/dashboard/candidate/profile");
    expect(router.back).not.toHaveBeenCalled();
  });

  it("falls back to router.push() when referrer is external origin", () => {
    const router = { back: vi.fn(), push: vi.fn() } as unknown as Parameters<
      typeof navigateBackWithFallback
    >[0];
    vi.stubGlobal("window", {
      history: { length: 4 },
      location: { origin: "http://localhost:3000" },
    });
    vi.stubGlobal("document", {
      referrer: "https://external.example.com/",
    });

    navigateBackWithFallback(router);

    expect(router.push).toHaveBeenCalledWith("/dashboard/candidate/profile");
    expect(router.back).not.toHaveBeenCalled();
  });
});
