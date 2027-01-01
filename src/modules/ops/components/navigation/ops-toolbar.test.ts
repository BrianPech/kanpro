import { describe, expect, it } from "vitest";
import { resolveOpsToolbarConfig } from "./ops-toolbar";

describe("resolveOpsToolbarConfig", () => {
  it("resolves root screens with large titles and expected right actions", () => {
    expect(resolveOpsToolbarConfig("/ops")).toEqual({
      variant: "root",
      titleKey: "home",
      rightAction: "avatar",
    });

    expect(resolveOpsToolbarConfig("/ops/companies")).toEqual({
      variant: "root",
      titleKey: "companies",
      rightAction: "filter",
    });

    expect(resolveOpsToolbarConfig("/ops/users")).toEqual({
      variant: "root",
      titleKey: "users",
      rightAction: "filter",
    });

    expect(resolveOpsToolbarConfig("/ops/moderation")).toEqual({
      variant: "root",
      titleKey: "moderation",
      rightAction: "filter",
    });
  });

  it("resolves detail and settings routes with back navigation and right actions", () => {
    expect(resolveOpsToolbarConfig("/ops/companies/123")).toEqual({
      variant: "detail",
      titleKey: "companyDetail",
      rightAction: "menu",
      backHref: "/ops/companies",
    });

    expect(resolveOpsToolbarConfig("/ops/users/abc")).toEqual({
      variant: "detail",
      titleKey: "userDetail",
      rightAction: "menu",
      backHref: "/ops/users",
    });

    expect(resolveOpsToolbarConfig("/ops/moderation/case-9")).toEqual({
      variant: "detail",
      titleKey: "moderationDetail",
      rightAction: "menu",
      backHref: "/ops/moderation",
    });

    expect(resolveOpsToolbarConfig("/ops/settings")).toEqual({
      variant: "detail",
      titleKey: "settings",
      rightAction: "none",
      backHref: "/ops",
    });

    expect(resolveOpsToolbarConfig("/ops/settings/password")).toEqual({
      variant: "detail",
      titleKey: "password",
      rightAction: "none",
      backHref: "/ops/settings",
    });

    expect(resolveOpsToolbarConfig("/ops/settings/two-factor")).toEqual({
      variant: "detail",
      titleKey: "twoFactor",
      rightAction: "none",
      backHref: "/ops/settings",
    });

    expect(resolveOpsToolbarConfig("/ops/settings/sessions")).toEqual({
      variant: "detail",
      titleKey: "sessions",
      rightAction: "none",
      backHref: "/ops/settings",
    });

    expect(resolveOpsToolbarConfig("/ops/settings/maintenance")).toEqual({
      variant: "detail",
      titleKey: "maintenance",
      rightAction: "none",
      backHref: "/ops/settings",
    });

    expect(
      resolveOpsToolbarConfig("/ops/settings/company-registration")
    ).toEqual({
      variant: "detail",
      titleKey: "companyRegistration",
      rightAction: "none",
      backHref: "/ops/settings",
    });

    expect(resolveOpsToolbarConfig("/ops/settings/categories")).toEqual({
      variant: "detail",
      titleKey: "categories",
      rightAction: "add",
      backHref: "/ops/settings",
    });
  });
});
