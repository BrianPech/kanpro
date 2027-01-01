import { describe, expect, it, vi } from "vitest";
import {
  disableAllOpsTwoFactor,
  listOpsTwoFactorFactors,
  startOpsTwoFactorEnrollment,
  verifyOpsTwoFactorEnrollment,
  type OpsMfaClient,
} from "./ops-two-factor.service";

function createMockMfa(overrides?: Partial<OpsMfaClient>): OpsMfaClient {
  return {
    listFactors: vi.fn().mockResolvedValue({ data: { totp: [], all: [] }, error: null }),
    enroll: vi.fn().mockResolvedValue({
      data: {
        id: "factor-new",
        totp: {
          qr_code: "data:image/svg+xml;utf8,<svg/>",
          secret: "JBSWY3DPEHPK3PXP",
          uri: "otpauth://totp/kanpro",
        },
      },
      error: null,
    }),
    challengeAndVerify: vi.fn().mockResolvedValue({ data: {}, error: null }),
    unenroll: vi.fn().mockResolvedValue({ data: {}, error: null }),
    ...overrides,
  };
}

describe("ops-two-factor.service", () => {
  it("lists only verified TOTP factors", async () => {
    const mfa = createMockMfa({
      listFactors: vi.fn().mockResolvedValue({
        data: {
          totp: [],
          all: [
            {
              id: "f1",
              friendly_name: "Authenticator",
              factor_type: "totp",
              status: "verified",
              created_at: "2027-01-01T00:00:00Z",
            },
            {
              id: "f2",
              friendly_name: "Pending",
              factor_type: "totp",
              status: "unverified",
              created_at: "2027-01-01T00:01:00Z",
            },
          ],
        },
        error: null,
      }),
    });

    const result = await listOpsTwoFactorFactors(mfa);
    expect(result).toEqual([
      {
        id: "f1",
        friendlyName: "Authenticator",
        createdAt: "2027-01-01T00:00:00Z",
      },
    ]);
  });

  it("cleans up stale unverified TOTP factors before enrolling", async () => {
    const mfa = createMockMfa({
      listFactors: vi.fn().mockResolvedValue({
        data: {
          totp: [],
          all: [
            {
              id: "stale-1",
              factor_type: "totp",
              status: "unverified",
              created_at: "2027-01-01T00:00:00Z",
            },
          ],
        },
        error: null,
      }),
    });

    const result = await startOpsTwoFactorEnrollment(mfa, "App principal");
    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: "stale-1" });
    expect(mfa.enroll).toHaveBeenCalledWith({
      factorType: "totp",
      friendlyName: "App principal",
    });
    expect(result).toEqual({
      ok: true,
      data: {
        factorId: "factor-new",
        qrCode: "data:image/svg+xml;utf8,<svg/>",
        secret: "JBSWY3DPEHPK3PXP",
      },
    });
  });

  it("verifies a 6-digit code and disables all verified factors", async () => {
    const mfa = createMockMfa({
      listFactors: vi.fn().mockResolvedValue({
        data: {
          totp: [],
          all: [
            {
              id: "v1",
              factor_type: "totp",
              status: "verified",
              created_at: "2027-01-01T00:00:00Z",
            },
            {
              id: "v2",
              factor_type: "totp",
              status: "verified",
              created_at: "2027-01-01T00:02:00Z",
            },
          ],
        },
        error: null,
      }),
    });

    expect(await verifyOpsTwoFactorEnrollment(mfa, "factor-new", "123456")).toEqual({
      ok: true,
    });
    expect(await disableAllOpsTwoFactor(mfa)).toEqual({ ok: true });
    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: "v1" });
    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: "v2" });
  });
});
