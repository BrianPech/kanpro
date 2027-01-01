import { describe, expect, it } from "vitest";
import {
  countVacanciesForCategories,
  slugifyCategoryName,
} from "./ops-categories.service";

describe("ops-categories.service", () => {
  it("slugifies Spanish category names removing accents", () => {
    expect(slugifyCategoryName("  Administración y Operaciones ")).toBe(
      "administracion-y-operaciones"
    );
    expect(slugifyCategoryName("Logística & Transporte")).toBe(
      "logistica-transporte"
    );
  });

  it("counts vacancies by category_id and legacy category name without double counting", () => {
    const categories = [
      { id: "c1", name: "Alimentos y Bebidas", slug: "alimentos", is_active: true },
      { id: "c2", name: "Tecnología y Digital", slug: "tecnologia", is_active: false },
    ];
    const vacancies = [
      { category_id: "c1", category: "Alimentos y Bebidas" },
      { category_id: null, category: "Alimentos y Bebidas" },
      { category_id: "c2", category: null },
      { category_id: null, category: "Otra inexistente" },
    ];

    expect(countVacanciesForCategories(categories, vacancies)).toEqual([
      {
        id: "c1",
        name: "Alimentos y Bebidas",
        slug: "alimentos",
        isActive: true,
        vacancyCount: 2,
      },
      {
        id: "c2",
        name: "Tecnología y Digital",
        slug: "tecnologia",
        isActive: false,
        vacancyCount: 1,
      },
    ]);
  });
});
