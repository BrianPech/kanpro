import { describe, it, expect } from "vitest";
import { companyAccountSchema } from "../company-account.schema";

describe("companyAccountSchema", () => {
  it("acepta un perfil válido con datos opcionales", () => {
    const parsed = companyAccountSchema.safeParse({
      full_name: "  Brian Sadiel  ",
      whatsapp_number: "+52 999 000 0123",
      location: "Mérida, Yucatán",
      avatar_url: "https://cdn.example.com/avatar.webp",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.full_name).toBe("Brian Sadiel");
    }
  });

  it("rechaza nombres vacíos o demasiado cortos", () => {
    const parsed = companyAccountSchema.safeParse({
      full_name: "A",
      whatsapp_number: "",
      location: "",
      avatar_url: "",
    });

    expect(parsed.success).toBe(false);
  });
});
