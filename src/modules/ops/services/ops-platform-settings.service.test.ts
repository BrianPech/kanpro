import { describe, expect, it } from "vitest";
import { DEFAULT_MAINTENANCE_MESSAGE } from "../schemas/maintenance.schema";
import { DEFAULT_CLOSED_REGISTRATION_MESSAGE } from "../schemas/company-registration.schema";
import {
  parseCompanyRegistrationConfig,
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

  it("defaults company registration config safely and parses stored values", () => {
    expect(parseCompanyRegistrationOpen(null)).toBe(true);
    expect(parseCompanyRegistrationOpen({ open: true })).toBe(true);
    expect(parseCompanyRegistrationOpen({ open: false })).toBe(false);

    expect(parseCompanyRegistrationConfig(null)).toEqual({
      open: true,
      requireVerificationBeforePublish: true,
      closedMessage: DEFAULT_CLOSED_REGISTRATION_MESSAGE,
    });

    expect(
      parseCompanyRegistrationConfig({
        open: false,
        requireVerificationBeforePublish: false,
        closedMessage: "  Registro pausado temporalmente  ",
      })
    ).toEqual({
      open: false,
      requireVerificationBeforePublish: false,
      closedMessage: "Registro pausado temporalmente",
    });
  });
});
