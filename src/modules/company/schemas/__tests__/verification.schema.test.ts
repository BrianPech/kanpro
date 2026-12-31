import { describe, it, expect } from "vitest";
import { saveCompanyVerificationSchema } from "../verification.schema";

describe("saveCompanyVerificationSchema: RFC validation", () => {
  it("rechaza el RFC genérico XAXX010101000 con mensaje claro", () => {
    const result = saveCompanyVerificationSchema.safeParse({
      rfc: "XAXX010101000",
      fiscal_regime: "persona_fisica",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        "Ingresa el RFC de tu empresa"
      );
    }
  });

  it("rechaza el RFC genérico extranjero XEXX010101000 (case-insensitive)", () => {
    const result = saveCompanyVerificationSchema.safeParse({
      rfc: " xexx010101000 ",
      fiscal_regime: "persona_fisica",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        "Ingresa el RFC de tu empresa"
      );
    }
  });

  it("acepta un RFC válido de empresa", () => {
    const result = saveCompanyVerificationSchema.safeParse({
      rfc: "HDS210514AB9",
      fiscal_regime: "persona_moral",
    });
    expect(result.success).toBe(true);
  });
});
