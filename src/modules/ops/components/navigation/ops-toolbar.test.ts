import { describe, expect, it } from "vitest";
import { resolveOpsToolbarConfig } from "./ops-toolbar";

describe("resolveOpsToolbarConfig", () => {
  it("resolves root screens with large titles and expected right actions", () => {
    expect(resolveOpsToolbarConfig("/ops")).toEqual({
      variant: "root",
      title: "Inicio",
      rightAction: "avatar",
    });

    expect(resolveOpsToolbarConfig("/ops/companies")).toEqual({
      variant: "root",
      title: "Empresas",
      rightAction: "filter",
    });

    expect(resolveOpsToolbarConfig("/ops/users")).toEqual({
      variant: "root",
      title: "Usuarios",
      rightAction: "filter",
    });

    expect(resolveOpsToolbarConfig("/ops/moderation")).toEqual({
      variant: "root",
      title: "Moderación",
      rightAction: "filter",
    });
  });

  it("resolves detail routes with back navigation, short title, and menu action", () => {
    expect(resolveOpsToolbarConfig("/ops/companies/123")).toEqual({
      variant: "detail",
      title: "Empresa",
      rightAction: "menu",
      backHref: "/ops/companies",
    });

    expect(resolveOpsToolbarConfig("/ops/users/abc")).toEqual({
      variant: "detail",
      title: "Usuario",
      rightAction: "menu",
      backHref: "/ops/users",
    });

    expect(resolveOpsToolbarConfig("/ops/moderation/case-9")).toEqual({
      variant: "detail",
      title: "Caso",
      rightAction: "menu",
      backHref: "/ops/moderation",
    });
  });
});
