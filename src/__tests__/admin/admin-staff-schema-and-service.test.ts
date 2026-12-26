import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  createAdminStaffSchema,
  toggleAdminStaffStatusSchema,
  updateAdminStaffSchema,
} from "@/modules/admin/schemas/staff.schema";
import {
  listAdminStaffMembers,
  revokeAdminStaffMember,
} from "@/modules/admin/services/admin-staff.service";

describe("Admin Staff Zod Schemas", () => {
  it("normalizes email and validates createAdminStaffSchema", () => {
    const parsed = createAdminStaffSchema.safeParse({
      name: "  Sofía Admin  ",
      email: "  SOFIA@KANPRO.MX ",
      whatsappNumber: "9991234567",
      subRole: "ops_admin",
      department: "Operaciones",
      permissions: ["manage_users", "analytics_access"],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Sofía Admin");
      expect(parsed.data.email).toBe("sofia@kanpro.mx");
    }

    expect(
      createAdminStaffSchema.safeParse({
        name: "",
        email: "invalido",
        subRole: "invalid_role",
        department: "Ops",
        permissions: [],
      }).success
    ).toBe(false);
  });

  it("validates updateAdminStaffSchema and toggleAdminStaffStatusSchema", () => {
    expect(
      updateAdminStaffSchema.safeParse({
        profileId: "admin-1",
        name: "Carlos",
        email: "carlos@kanpro.mx",
        whatsappNumber: "",
        subRole: "support",
        department: "Soporte",
        permissions: ["verify_documents"],
        status: "active",
      }).success
    ).toBe(true);

    expect(
      toggleAdminStaffStatusSchema.safeParse({
        profileId: "admin-1",
        status: "unknown",
      }).success
    ).toBe(false);
  });
});

describe("Admin Staff Service (isolated security invariants)", () => {
  it("applies fail-closed defaults (suspended + empty permissions) for orphan admin profiles", async () => {
    const supabaseAdmin = {
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                order: () =>
                  Promise.resolve({
                    data: [
                      {
                        id: "orphan-admin-1",
                        full_name: "Admin Huérfano",
                        email: "orphan@kanpro.mx",
                        whatsapp_number: null,
                        avatar_url: null,
                        role: "admin",
                        created_at: "2026-01-01T00:00:00Z",
                        updated_at: "2026-01-01T00:00:00Z",
                      },
                    ],
                    error: null,
                  }),
              }),
            }),
          };
        }
        if (table === "admin_staff_members") {
          return {
            select: () => Promise.resolve({ data: [], error: null }),
          };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    const items = await listAdminStaffMembers(supabaseAdmin);
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe("suspended");
    expect(items[0].permissions).toEqual([]);
  });

  it("blocks self-deletion before touching database", async () => {
    const fromMock = vi.fn();
    const supabaseAdmin = {
      from: fromMock,
    } as unknown as SupabaseClient<Database>;

    await expect(
      revokeAdminStaffMember(supabaseAdmin, "super-1", "super-1")
    ).rejects.toThrow("No puede dar de baja su propio usuario administrador.");

    expect(fromMock).not.toHaveBeenCalled();
  });
});
