import { describe, expect, it } from "vitest";
import {
  calculateDeltaPercent,
  resolveOverviewWindow,
} from "@/modules/admin/schemas/overview.schema";

describe("overview.schema", () => {
  const fixedNow = new Date("2026-12-26T15:00:00.000Z");

  it("defaults to 30d window and calculates equal previous window", () => {
    const win = resolveOverviewWindow({}, fixedNow);
    expect(win.preset).toBe("30d");
    expect(win.daysCount).toBe(30);
    expect(win.fromIso).toBe("2026-11-27T00:00:00.000Z");
    expect(win.toIso).toBe("2026-12-26T23:59:59.999Z");
    expect(win.previousFromIso).toBe("2026-10-28T00:00:00.000Z");
    expect(win.previousToIso).toBe("2026-11-26T23:59:59.999Z");
  });

  it("resolves today and 7d presets accurately", () => {
    const today = resolveOverviewWindow({ range: "today" }, fixedNow);
    expect(today.daysCount).toBe(1);
    expect(today.fromIso).toBe("2026-12-26T00:00:00.000Z");
    expect(today.previousFromIso).toBe("2026-12-25T00:00:00.000Z");

    const week = resolveOverviewWindow({ range: "7d" }, fixedNow);
    expect(week.daysCount).toBe(7);
    expect(week.fromIso).toBe("2026-12-20T00:00:00.000Z");
  });

  it("normalizes inverted custom ranges and falls back cleanly on invalid dates", () => {
    const custom = resolveOverviewWindow(
      { range: "custom", from: "2026-12-10", to: "2026-12-01" },
      fixedNow
    );
    expect(custom.preset).toBe("custom");
    expect(custom.daysCount).toBe(10);
    expect(custom.fromIso).toBe("2026-12-01T00:00:00.000Z");
    expect(custom.toIso).toBe("2026-12-10T23:59:59.999Z");

    const invalid = resolveOverviewWindow(
      { range: "custom", from: "not-a-date", to: "2026-12-10" },
      fixedNow
    );
    expect(invalid.preset).toBe("30d");
    expect(invalid.daysCount).toBe(30);
  });

  it("calculates percentage deltas safely including zero-baseline edge cases", () => {
    expect(calculateDeltaPercent(0, 0)).toBe(0);
    expect(calculateDeltaPercent(5, 0)).toBeNull();
    expect(calculateDeltaPercent(15, 10)).toBe(50);
    expect(calculateDeltaPercent(5, 10)).toBe(-50);
  });
});
