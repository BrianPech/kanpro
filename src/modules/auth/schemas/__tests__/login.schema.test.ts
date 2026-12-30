import { describe, expect, it } from "vitest";
import { loginEmailSchema, loginSchema } from "../login.schema";

describe("loginSchema", () => {
  it("sanitizes email (trim, lowercase, zero-width chars) and accepts valid credentials", () => {
    const result = loginSchema.safeParse({
      email: "  \u200BAdmin@KanPro.MX\uFEFF  ",
      password: "Password123!",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("admin@kanpro.mx");
      expect(result.data.password).toBe("Password123!");
    }
  });

  it("rejects invalid email and short password", () => {
    const result = loginSchema.safeParse({
      email: "no-es-correo",
      password: "123",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path[0]);
      expect(paths).toContain("email");
      expect(paths).toContain("password");
    }
  });

  it("strips null bytes from password and rejects oversized passwords", () => {
    const withNull = loginSchema.safeParse({
      email: "user@kanpro.mx",
      password: "Password\u0000123",
    });
    expect(withNull.success).toBe(true);
    if (withNull.success) {
      expect(withNull.data.password).toBe("Password123");
    }

    const tooLong = loginSchema.safeParse({
      email: "user@kanpro.mx",
      password: "a".repeat(129),
    });
    expect(tooLong.success).toBe(false);
  });

  it("validates recovery email with loginEmailSchema", () => {
    expect(loginEmailSchema.safeParse("  USER@Example.COM ").success).toBe(true);
    expect(loginEmailSchema.safeParse("").success).toBe(false);
  });
});
