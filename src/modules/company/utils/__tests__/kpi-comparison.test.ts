import { describe, expect, it } from "vitest";
import { buildMonthlyComparison } from "../kpi-comparison";

describe("buildMonthlyComparison", () => {
  it("computes positive percentage change", () => {
    expect(buildMonthlyComparison(56, 50, "asistencias")).toEqual({
      percentChange: 12,
      delta: 6,
      trend: "up",
      label: "+12% vs mes pasado",
    });
  });

  it("computes negative percentage change", () => {
    expect(buildMonthlyComparison(40, 50, "asistencias")).toEqual({
      percentChange: -20,
      delta: -10,
      trend: "down",
      label: "-20% vs mes pasado",
    });
  });

  it("returns neutral when values are equal or both zero", () => {
    expect(buildMonthlyComparison(0, 0, "nuevas").trend).toBe("neutral");
    expect(buildMonthlyComparison(10, 10, "nuevas").label).toBe(
      "Sin cambios vs mes pasado"
    );
  });

  it("handles zero previous baseline without NaN or Infinity", () => {
    expect(buildMonthlyComparison(4, 0, "nuevas")).toEqual({
      percentChange: null,
      delta: 4,
      trend: "up",
      label: "+4 nuevas este mes",
    });
  });
});
