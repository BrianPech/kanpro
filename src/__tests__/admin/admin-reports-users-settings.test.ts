import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  banUserAccountSchema,
  resolveReportSchema,
  toggleCompanyVerificationSchema,
} from "@/modules/admin/schemas/reports.schema";
import {
  toggleUserStatusSchema,
  updateUserProfileSchema,
  updateUserRoleSchema,
} from "@/modules/admin/schemas/users.schema";
import { systemSettingsSchema } from "@/modules/admin/schemas/settings.schema";
import { banReportedUserAccount } from "@/modules/admin/services/admin-reports.service";
import {
  changeUserAccountStatus,
  changeUserRole,
  editUserProfile,
} from "@/modules/admin/services/admin-users-mutations.service";
import { upsertSystemSettingsBatch } from "@/modules/admin/services/admin-settings.service";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

describe("P1-A.4 Zod Schemas (reports, users, settings)", () => {
  it("validates reports schemas and rejects empty reason or invalid status", () => {
    expect(
      banUserAccountSchema.safeParse({ userId: "u-1", reason: "Fraude" })
        .success
    ).toBe(true);
    expect(
      banUserAccountSchema.safeParse({ userId: "u-1", reason: "   " }).success
    ).toBe(false);
    expect(
      resolveReportSchema.safeParse({
        reportId: "rep-1",
        status: "dismissed",
      }).success
    ).toBe(true);
    expect(
      resolveReportSchema.safeParse({
        reportId: "rep-1",
        status: "unknown",
      }).success
    ).toBe(false);
    expect(
      toggleCompanyVerificationSchema.safeParse({
        companyId: "c-1",
        isVerified: true,
      }).success
    ).toBe(true);
  });

  it("validates users and settings schemas", () => {
    expect(
      updateUserRoleSchema.safeParse({ userId: "u-1", newRole: "company" })
        .success
    ).toBe(true);
    expect(
      updateUserRoleSchema.safeParse({ userId: "u-1", newRole: "superadmin" })
        .success
    ).toBe(false);
    expect(
      toggleUserStatusSchema.safeParse({
        userId: "u-1",
        newStatus: "suspended",
      }).success
    ).toBe(true);
    expect(
      updateUserProfileSchema.safeParse({
        userId: "u-1",
        fullName: "   ",
        role: "candidate",
      }).success
    ).toBe(false);
    expect(systemSettingsSchema.safeParse({ "": "bad" }).success).toBe(false);
    expect(
      systemSettingsSchema.safeParse({ demo_rollout: { activePhase: 2 } })
        .success
    ).toBe(true);
  });
});

describe("P1-A.4 Service Invariants (self-protection & batch persistence)", () => {
  it("blocks self-ban, self-demotion, and self-suspension before hitting DB", async () => {
    const fromMock = vi.fn();
    const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

    await expect(
      banReportedUserAccount(supabase, "admin-1", {
        userId: "admin-1",
        reason: "test",
      })
    ).rejects.toThrow("No puede banear su propia cuenta de administrador.");

    await expect(
      changeUserRole(supabase, "admin-1", {
        userId: "admin-1",
        newRole: "candidate",
      })
    ).rejects.toThrow("No puede revocar sus propios permisos de administrador.");

    await expect(
      editUserProfile(supabase, "admin-1", {
        userId: "admin-1",
        fullName: "Admin",
        role: "candidate",
      })
    ).rejects.toThrow("No puede revocar sus propios permisos de administrador.");

    await expect(
      changeUserAccountStatus(supabase, "admin-1", {
        userId: "admin-1",
        newStatus: "suspended",
      })
    ).rejects.toThrow("No puede desactivar o suspender su propia cuenta.");

    expect(fromMock).not.toHaveBeenCalled();
  });

  it("persists system settings batch via repository", async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    const supabase = {
      from: () => ({ upsert: upsertMock }),
    } as unknown as SupabaseClient<Database>;

    const res = await upsertSystemSettingsBatch(supabase, "admin-1", {
      general: { appName: "K'anPro" },
    });

    expect(res).toEqual({ success: true });
    expect(upsertMock).toHaveBeenCalledTimes(1);
  });
});

describe("P1-A.4 Actions RBAC & Privilege Escalation Protection", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("blocks non-super-admin ops_admin from promoting a user to admin via updateUserRole", async () => {
    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue({
        auth: {
          getUser: vi
            .fn()
            .mockResolvedValue({ data: { user: { id: "ops-admin-1" } } }),
        },
        from: (table: string) => {
          if (table === "profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: () =>
                    Promise.resolve({ data: { role: "admin" } }),
                }),
              }),
            };
          }
          if (table === "admin_staff_members") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: () =>
                    Promise.resolve({
                      data: {
                        sub_role: "ops_admin",
                        status: "active",
                        permissions: ["manage_users"],
                      },
                    }),
                }),
              }),
            };
          }
          return {};
        },
      }),
    }));

    const { updateUserRole } = await import(
      "@/modules/admin/actions/users.actions"
    );

    await expect(updateUserRole("candidate-1", "admin")).rejects.toThrow(
      /Super Administrador/i
    );
  });

  it("blocks non-admin callers on getVacancyReports", async () => {
    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue({
        auth: {
          getUser: vi
            .fn()
            .mockResolvedValue({ data: { user: { id: "cand-1" } } }),
        },
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({ data: { role: "candidate" } }),
            }),
          }),
        }),
      }),
    }));

    const { getVacancyReports } = await import(
      "@/modules/admin/actions/reports.actions"
    );

    await expect(getVacancyReports()).rejects.toThrow(
      /Acceso denegado: Se requieren permisos de administrador/i
    );
  });
});
