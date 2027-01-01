import { describe, expect, it, vi } from "vitest";
import {
  updateOpsPasswordService,
  type OpsPasswordAuthClient,
} from "./update-ops-password.service";

function createMockAuth(
  overrides?: Partial<OpsPasswordAuthClient>
): OpsPasswordAuthClient {
  return {
    signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides,
  };
}

describe("updateOpsPasswordService", () => {
  it("rejects when current password verification fails", async () => {
    const auth = createMockAuth({
      signInWithPassword: vi
        .fn()
        .mockResolvedValue({ error: { message: "Invalid login credentials" } }),
    });

    const result = await updateOpsPasswordService(auth, "admin@kanpro.test", {
      currentPassword: "WrongPassword1!",
      newPassword: "NewPassword1!",
      confirmPassword: "NewPassword1!",
      revokeOtherSessions: true,
    });

    expect(result).toEqual({ ok: false, code: "invalid_current_password" });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("rejects when new password matches current password", async () => {
    const auth = createMockAuth();

    const result = await updateOpsPasswordService(auth, "admin@kanpro.test", {
      currentPassword: "SamePassword1!",
      newPassword: "SamePassword1!",
      confirmPassword: "SamePassword1!",
      revokeOtherSessions: true,
    });

    expect(result).toEqual({ ok: false, code: "same_password" });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("updates password and revokes other sessions when enabled", async () => {
    const auth = createMockAuth();

    const result = await updateOpsPasswordService(auth, "admin@kanpro.test", {
      currentPassword: "OldPassword1!",
      newPassword: "NewPassword1!",
      confirmPassword: "NewPassword1!",
      revokeOtherSessions: true,
    });

    expect(result).toEqual({ ok: true, otherSessionsRevoked: true });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "NewPassword1!" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("skips revoking other sessions when switch is off", async () => {
    const auth = createMockAuth();

    const result = await updateOpsPasswordService(auth, "admin@kanpro.test", {
      currentPassword: "OldPassword1!",
      newPassword: "NewPassword1!",
      confirmPassword: "NewPassword1!",
      revokeOtherSessions: false,
    });

    expect(result).toEqual({ ok: true, otherSessionsRevoked: false });
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});
