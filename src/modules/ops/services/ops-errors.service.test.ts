import { describe, expect, it } from "vitest";
import { buildRequestErrorPayload } from "./ops-errors.service";

describe("buildRequestErrorPayload", () => {
  it("ignores Next.js control-flow digests (NEXT_REDIRECT / NEXT_NOT_FOUND)", () => {
    const redirectErr = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/login;307;",
    });
    expect(
      buildRequestErrorPayload(
        redirectErr,
        { path: "/ops", method: "GET" },
        { routeType: "render", routePath: "/ops" }
      )
    ).toBeNull();
  });

  it("normalizes unhandled server route errors without leaking headers", () => {
    const err = Object.assign(new Error("Database connection timeout"), {
      digest: "abc-123",
    });

    const payload = buildRequestErrorPayload(
      err,
      { path: "/api/webhooks/facturapi", method: "POST" },
      { routeType: "route", routePath: "/api/webhooks/facturapi" }
    );

    expect(payload).toEqual({
      severity: "critical",
      source: "route:/api/webhooks/facturapi",
      message: "Database connection timeout",
      context: {
        path: "/api/webhooks/facturapi",
        method: "POST",
        routePath: "/api/webhooks/facturapi",
        routeType: "route",
        routerKind: "App Router",
        digest: "abc-123",
      },
    });
  });
});
