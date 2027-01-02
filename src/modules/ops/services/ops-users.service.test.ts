import { describe, expect, it } from "vitest";
import {
  sanitizePostgrestSearch,
  validateBlockUserGuards,
} from "./ops-users.service";

describe("ops-users.service", () => {
  it("prevents blocking yourself or the last active admin", () => {
    expect(
      validateBlockUserGuards({
        actorId: "admin-1",
        targetId: "admin-1",
        targetRole: "admin",
        activeAdminsCount: 3,
      })
    ).toEqual({ ok: false, code: "cannot_block_self" });

    expect(
      validateBlockUserGuards({
        actorId: "admin-1",
        targetId: "admin-2",
        targetRole: "admin",
        activeAdminsCount: 1,
      })
    ).toEqual({ ok: false, code: "cannot_block_last_admin" });

    expect(
      validateBlockUserGuards({
        actorId: "admin-1",
        targetId: "admin-2",
        targetRole: "admin",
        activeAdminsCount: 2,
      })
    ).toEqual({ ok: true });

    expect(
      validateBlockUserGuards({
        actorId: "admin-1",
        targetId: "user-9",
        targetRole: "candidate",
        activeAdminsCount: 1,
      })
    ).toEqual({ ok: true });
  });

  it("sanitizes PostgREST filter characters from search queries", () => {
    expect(sanitizePostgrestSearch("  juan%,(test) ")).toBe("juan test");
  });
});
