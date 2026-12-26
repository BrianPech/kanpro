"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import type {
  SupportTicketItem,
  SupportTicketMessage,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "../types/support";
import {
  addTicketMessageSchema,
  adjustCompanyCreditsSchema,
  createSupportTicketSchema,
  nonEmptyIdSchema,
  quickResetUserStatusSchema,
  searchUserForSupportSchema,
  sendDirectUserNotificationSchema,
  updateTicketStatusSchema,
} from "../schemas/support.schema";
import {
  adjustCompanyCreditsBalance,
  appendTicketMessage,
  buildCompanyFullDiagnostic,
  cancelEmployeeInvitationFromSupport,
  changeTicketStatus,
  createSupportTicketRecord,
  findSupportTicketById,
  listCompanyInvitationsForSupport,
  listSupportTickets,
  listTicketMessages,
  notifyUserFromSupport,
  renewEmployeeInvitationFromSupport,
  rotateCompanyAttendanceKiosk,
  searchSupportUsers,
  setUserVerificationStatus,
  type CompanySupportDiagnosticResult,
  type SupportCompanyInvitation,
} from "../services/admin-support.service";

export type { CompanySupportDiagnosticResult, SupportCompanyInvitation };

function assertValid<T>(
  parsed: { success: true; data: T } | { success: false; error: { issues: Array<{ message: string }> } },
  fallbackMessage: string
): T {
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || fallbackMessage);
  }
  return parsed.data;
}

export async function getSupportTickets(): Promise<SupportTicketItem[]> {
  const { supabase } = await requireAdminAuth();
  return listSupportTickets(supabase);
}

export async function getSupportTicketById(
  id: string
): Promise<SupportTicketItem | null> {
  const { supabase } = await requireAdminAuth();
  const validId = assertValid(
    nonEmptyIdSchema.safeParse(id),
    "Identificador de ticket inválido."
  );
  return findSupportTicketById(supabase, validId);
}

export async function createSupportTicket(formData: {
  userId?: string;
  userEmail: string;
  userName: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
}) {
  const { supabase, user } = await requireAdminAuth();
  const input = assertValid(
    createSupportTicketSchema.safeParse(formData),
    "Datos del ticket inválidos."
  );

  const result = await createSupportTicketRecord(supabase, user.id, input);
  revalidatePath("/dashboard/admin/support");
  return result;
}

export async function getTicketMessages(
  ticketId: string
): Promise<SupportTicketMessage[]> {
  const { supabase } = await requireAdminAuth();
  const validTicketId = assertValid(
    nonEmptyIdSchema.safeParse(ticketId),
    "Identificador de ticket inválido."
  );
  return listTicketMessages(supabase, validTicketId);
}

export async function addTicketMessage(
  ticketId: string,
  message: string,
  isInternalNote: boolean = false
) {
  const { supabase, user } = await requireAdminAuth();
  const input = assertValid(
    addTicketMessageSchema.safeParse({ ticketId, message, isInternalNote }),
    "Datos de mensaje inválidos."
  );

  const result = await appendTicketMessage(supabase, user.id, input);
  revalidatePath("/dashboard/admin/support");
  revalidatePath(`/dashboard/admin/support/tickets/${input.ticketId}`);
  return result;
}

export async function updateTicketStatus(
  ticketId: string,
  newStatus: TicketStatus,
  newPriority?: TicketPriority
) {
  const { supabase } = await requireAdminAuth();
  const input = assertValid(
    updateTicketStatusSchema.safeParse({ ticketId, newStatus, newPriority }),
    "Parámetros de actualización de ticket inválidos."
  );

  const result = await changeTicketStatus(supabase, input);
  revalidatePath("/dashboard/admin/support");
  revalidatePath(`/dashboard/admin/support/tickets/${input.ticketId}`);
  return result;
}

export async function searchUserForSupport(query: string) {
  const { supabase } = await requireAdminAuth();
  const parsed = searchUserForSupportSchema.safeParse({ query });
  if (!parsed.success) return [];
  return searchSupportUsers(supabase, parsed.data.query);
}

export async function sendDirectUserNotification(
  userId: string,
  title: string,
  message: string
) {
  const { supabase } = await requireAdminAuth();
  const input = assertValid(
    sendDirectUserNotificationSchema.safeParse({ userId, title, message }),
    "Datos de notificación inválidos."
  );
  return notifyUserFromSupport(supabase, input);
}

export async function adjustCompanyCredits(
  companyId: string,
  creditAmount: number
) {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "manage_companies",
  });
  const input = assertValid(
    adjustCompanyCreditsSchema.safeParse({ companyId, creditAmount }),
    "Parámetros de ajuste de créditos inválidos."
  );

  const result = await adjustCompanyCreditsBalance(supabase, input);
  revalidatePath("/dashboard/admin/support");
  revalidatePath("/dashboard/admin/users");
  return result;
}

export async function quickResetUserStatus(
  userId: string,
  isVerified: boolean
) {
  const { supabase } = await requireAdminAuth();
  const input = assertValid(
    quickResetUserStatusSchema.safeParse({ userId, isVerified }),
    "Parámetros de estado de verificación inválidos."
  );

  const result = await setUserVerificationStatus(supabase, input);
  revalidatePath("/dashboard/admin/support");
  revalidatePath("/dashboard/admin/users");
  return result;
}

export async function getCompanyInvitationsForSupport(
  companyId: string
): Promise<SupportCompanyInvitation[]> {
  const { supabase } = await requireAdminAuth();
  const validCompanyId = assertValid(
    nonEmptyIdSchema.safeParse(companyId),
    "Identificador de empresa inválido."
  );
  return listCompanyInvitationsForSupport(supabase, validCompanyId);
}

export async function resendEmployeeInvitation(invitationId: string) {
  const { supabase } = await requireAdminAuth();
  const validInvitationId = assertValid(
    nonEmptyIdSchema.safeParse(invitationId),
    "Identificador de invitación inválido."
  );

  const result = await renewEmployeeInvitationFromSupport(
    supabase,
    validInvitationId
  );
  revalidatePath("/dashboard/admin/support");
  revalidatePath("/dashboard/company/employees");
  return result;
}

export async function cancelEmployeeInvitation(invitationId: string) {
  const { supabase } = await requireAdminAuth();
  const validInvitationId = assertValid(
    nonEmptyIdSchema.safeParse(invitationId),
    "Identificador de invitación inválido."
  );

  const result = await cancelEmployeeInvitationFromSupport(
    supabase,
    validInvitationId
  );
  revalidatePath("/dashboard/admin/support");
  revalidatePath("/dashboard/company/employees");
  return result;
}

export async function resetCompanyAttendanceKiosk(companyId: string) {
  const { supabase } = await requireAdminAuth();
  const validCompanyId = assertValid(
    nonEmptyIdSchema.safeParse(companyId),
    "Identificador de empresa inválido."
  );

  const result = await rotateCompanyAttendanceKiosk(supabase, validCompanyId);
  revalidatePath("/dashboard/admin/support");
  revalidatePath("/dashboard/company/attendance");
  return result;
}

export async function getCompanyFullDiagnostic(
  companyId: string
): Promise<CompanySupportDiagnosticResult> {
  const { supabase } = await requireAdminAuth();
  const validCompanyId = assertValid(
    nonEmptyIdSchema.safeParse(companyId),
    "Identificador de empresa inválido."
  );
  return buildCompanyFullDiagnostic(supabase, validCompanyId);
}
