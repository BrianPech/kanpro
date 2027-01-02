import { describe, expect, it } from "vitest";
import { resolveCompanyStatusPatch } from "./ops-company-detail.service";

describe("resolveCompanyStatusPatch", () => {
  it("maps approve, reject, suspend, and reactivate actions to the right DB columns", () => {
    expect(resolveCompanyStatusPatch("approve")).toMatchObject({
      verification_status: "approved",
      subscription_status: "active",
    });

    expect(resolveCompanyStatusPatch("reject")).toMatchObject({
      verification_status: "rejected",
      subscription_status: "active",
    });

    expect(resolveCompanyStatusPatch("suspend")).toMatchObject({
      subscription_status: "suspended",
    });
    expect(resolveCompanyStatusPatch("suspend").verification_status).toBeUndefined();

    expect(resolveCompanyStatusPatch("reactivate")).toMatchObject({
      subscription_status: "active",
    });
  });
});
