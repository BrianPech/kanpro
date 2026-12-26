import { describe, expect, it } from "vitest";
import { getVacanciesByLocationSchema } from "@/modules/candidate/schemas/vacancies-feed.schema";

describe("getVacanciesByLocationSchema", () => {
  it("applies defaults and accepts valid trimmed filters", () => {
    const parsed = getVacanciesByLocationSchema.safeParse({
      searchQuery: "  mesero  ",
      locationQuery: " Mérida ",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.searchQuery).toBe("mesero");
      expect(parsed.data.locationQuery).toBe("Mérida");
      expect(parsed.data.page).toBe(0);
      expect(parsed.data.limit).toBe(20);
    }
  });

  it("rejects negative pagination and oversized limits", () => {
    expect(
      getVacanciesByLocationSchema.safeParse({ page: -1 }).success
    ).toBe(false);
    expect(
      getVacanciesByLocationSchema.safeParse({ limit: 500 }).success
    ).toBe(false);
  });
});
