import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  addTicketMessageSchema,
  adjustCompanyCreditsSchema,
  createSupportTicketSchema,
  sendDirectUserNotificationSchema,
  updateTicketStatusSchema,
} from "@/modules/admin/schemas/support.schema";
import {
  adjustCompanyCreditsBalance,
  appendTicketMessage,
  searchSupportUsers,
} from "@/modules/admin/services/admin-support.service";

describe("Admin Support Zod Schemas", () => {
  it("validates createSupportTicketSchema and rejects invalid email or empty subject", () => {
    expect(
      createSupportTicketSchema.safeParse({
        userEmail: "soporte@empresa.mx",
        userName: "Ana López",
        subject: "Problema de acceso",
        description: "No puedo iniciar sesión",
        category: "cuenta_acceso",
        priority: "alta",
      }).success
    ).toBe(true);

    expect(
      createSupportTicketSchema.safeParse({
        userEmail: "no-es-correo",
        userName: "Ana",
        subject: "   ",
        description: "Desc",
        category: "cuenta_acceso",
        priority: "alta",
      }).success
    ).toBe(false);
  });

  it("validates message, status, notification, and credits schemas", () => {
    expect(
      addTicketMessageSchema.safeParse({ ticketId: "tk-1", message: "   " })
        .success
    ).toBe(false);
    expect(
      updateTicketStatusSchema.safeParse({
        ticketId: "tk-1",
        newStatus: "invalido",
      }).success
    ).toBe(false);
    expect(
      sendDirectUserNotificationSchema.safeParse({
        userId: "u-1",
        title: "Aviso",
        message: "Contenido",
      }).success
    ).toBe(true);
    expect(
      adjustCompanyCreditsSchema.safeParse({
        companyId: "c-1",
        creditAmount: 1.5,
      }).success
    ).toBe(false);
    expect(
      adjustCompanyCreditsSchema.safeParse({
        companyId: "c-1",
        creditAmount: -5,
      }).success
    ).toBe(true);
  });
});

describe("Admin Support Service (isolated)", () => {
  it("searchSupportUsers returns [] for short/sanitized queries without hitting DB", async () => {
    const fromMock = vi.fn();
    const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

    expect(await searchSupportUsers(supabase, "a")).toEqual([]);
    expect(await searchSupportUsers(supabase, "(,) ")).toEqual([]);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("appendTicketMessage transitions abierto -> en_proceso and skips notification for internal notes", async () => {
    let ticketUpdate: Record<string, unknown> | null = null;
    const notifInsert = vi.fn().mockResolvedValue({ error: null });

    const supabase = {
      from: (table: string) => {
        if (table === "support_ticket_messages") {
          return { insert: vi.fn().mockResolvedValue({ error: null }) };
        }
        if (table === "support_tickets") {
          return {
            select: () => ({
              eq: () => ({
                single: () =>
                  Promise.resolve({
                    data: {
                      user_id: "user-1",
                      status: "abierto",
                      ticket_number: "TK-1001",
                    },
                  }),
              }),
            }),
            update: (payload: Record<string, unknown>) => {
              ticketUpdate = payload;
              return { eq: () => Promise.resolve({ error: null }) };
            },
          };
        }
        if (table === "notifications") {
          return { insert: notifInsert };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    await appendTicketMessage(supabase, "admin-1", {
      ticketId: "tk-1",
      message: "Nota interna",
      isInternalNote: true,
    });

    expect(ticketUpdate).toMatchObject({ status: "en_proceso" });
    expect(notifInsert).not.toHaveBeenCalled();
  });

  it("adjustCompanyCreditsBalance falls back on PGRST202 and clamps negative balance at 0", async () => {
    let updatedCredits: number | undefined;
    const supabase = {
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "function not found", code: "PGRST202" },
      }),
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({ data: { credits_available: 3 }, error: null }),
          }),
        }),
        update: (payload: { credits_available: number }) => {
          updatedCredits = payload.credits_available;
          return { eq: () => Promise.resolve({ error: null }) };
        },
      }),
    } as unknown as SupabaseClient<Database>;

    const res = await adjustCompanyCreditsBalance(supabase, {
      companyId: "comp-1",
      creditAmount: -10,
    });

    expect(res).toEqual({ success: true, newCredits: 0 });
    expect(updatedCredits).toBe(0);
  });
});
