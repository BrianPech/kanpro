import { describe, expect, it } from "vitest";
import { DEFAULT_MAINTENANCE_MESSAGE } from "../schemas/maintenance.schema";
import {
  parseCompanyRegistrationOpen,
  parseMaintenanceValue,
} from "./ops-platform-settings.service";

describe("ops-platform-settings.service", () => {
  it("falls back to safe defaults when maintenance setting is missing or empty", () => {
    expect(parseMaintenanceValue(null)).toEqual({
      enabled: false,
      message: DEFAULT_MAINTENANCE_MESSAGE,
      estimatedEnd: null,
    });

    expect(
      parseMaintenanceValue({
        enabled: true,
        message: "  Actualizando servidores  ",
        estimatedEnd: "2027-01-01T18:00",
      })
    ).toEqual({
      enabled: true,
      message: "Actualizando servidores",
      estimatedEnd: "2027-01-01T18:00",
    });
  });

  it("defaults company registration to open unless explicitly closed", () => {
    expect(parseCompanyRegistrationOpen(null)).toBe(true);
    expect(parseCompanyRegistrationOpen({ open: true })).toBe(true);
    expect(parseCompanyRegistrationOpen({ open: false })).toBe(false);
  });
});
