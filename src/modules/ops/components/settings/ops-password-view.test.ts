import { describe, expect, it } from "vitest";
import { evaluatePasswordRules } from "./ops-password-view";

describe("evaluatePasswordRules", () => {
  it("stays invalid until current password, all requirements, and confirmation match", () => {
    expect(evaluatePasswordRules("", "Abcdef1!", "Abcdef1!").isValid).toBe(
      false
    );
    expect(evaluatePasswordRules("old123", "abcdef1!", "abcdef1!").mixedCase).toBe(
      false
    );
    expect(evaluatePasswordRules("old123", "Abcdef1!", "Abcdef2!").matches).toBe(
      false
    );
    expect(evaluatePasswordRules("old123", "Abcdef1!", "Abcdef1!")).toEqual({
      minLength: true,
      mixedCase: true,
      hasNumber: true,
      hasSpecial: true,
      matches: true,
      isValid: true,
    });
  });
});
