import { describe, expect, it } from "vitest";
import { computePeriodDelta } from "./ops-home.service";

describe("computePeriodDelta", () => {
  it("computes positive, negative, zero, and baseline-zero deltas", () => {
    expect(computePeriodDelta(0, 0)).toEqual({ percent: 0, direction: "flat" });
    expect(computePeriodDelta(5, 0)).toEqual({ percent: 100, direction: "up" });
    expect(computePeriodDelta(15, 10)).toEqual({ percent: 50, direction: "up" });
    expect(computePeriodDelta(8, 10)).toEqual({ percent: -20, direction: "down" });
    expect(computePeriodDelta(10, 10)).toEqual({ percent: 0, direction: "flat" });
  });
});
