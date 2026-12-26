import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type {
  SupportTicketItem,
  SupportTicketMessage,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "../types/support";
import type {
  AddTicketMessageInput,
  AdjustCompanyCreditsInput,
  CreateSupportTicketInput,
  QuickResetUserStatusInput,
  SendDirectUserNotificationInput,
  UpdateTicketStatusInput,
} from "../schemas/support.schema";
import {
  supportTicketsRepository,
  type SupportTicketWithProfile,
  type TicketProfileRelation,
} from "../repositories/support-tickets.repository";

export interface SupportCompanyInvitation {
  id: string;
  companyId: string;
  employeeId: string | null;
  fullName: string;
  email: string;
  position: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  salary: number | null;
}

export interface CompanySupportDiagnosticResult {
  company: Database["public"]["Tables"]["company_profiles"]["Row"] | null;
  vacancies: Database["public"]["Tables"]["vacancies"]["Row"][];
  employees: Database["public"]["Tables"]["company_employees"]["Row"][];
  invitations: Database["public"]["Tables"]["employee_invitations"]["Row"][];
  attendance: Array<
    Database["public"]["Tables"]["company_attendance"]["Row"] & {
      check_in: string | null;
    }
  >;
}

function formatTicketDate(iso: string | null): string {
  if (!iso) return "Reciente";
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapTicketRow(
  ticket: SupportTicketWithProfile,
  profile: TicketProfileRelation | null | undefined,
  messagesCount?: number
): SupportTicketItem {
  return {
    id: ticket.id,
    ticketNumber: ticket.ticket_number || `TK-${ticket.id.substring(0, 4)}`,
    userId: ticket.user_id || "",
    userName: profile?.full_name || "Usuario K’anPro",
    userEmail: profile?.email || "Sin correo",
    userRole:
      (profile?.role as "candidate" | "company" | "admin") || "candidate",
    userPhone: profile?.whatsapp_number || "",
    userAvatar: profile?.avatar_url || "",
    subject: ticket.subject,
    description: ticket.description,
    category: (ticket.category as TicketCategory) || "cuenta_acceso",
    priority: (ticket.priority as TicketPriority) || "media",
    status: (ticket.status as TicketStatus) || "abierto",
    assignedToId: ticket.assigned_to || undefined,
    internalNotes: ticket.internal_notes || undefined,
    createdAt: formatTicketDate(ticket.created_at),
    updatedAt: ticket.updated_at,
    ...(messagesCount !== undefined ? { messagesCount } : {}),
  };
}

export async function listSupportTickets(
  supabase: SupabaseClient<Database>
): Promise<SupportTicketItem[]> {
  const tickets = await supportTicketsRepository.listTicketsWithProfiles(supabase);
  if (tickets.length === 0) return [];

  const ticketIds = tickets.map((t) => t.id);
  const missingUserIds = Array.from(
    new Set(
      tickets
        .filter((t) => t.user_id && !t.profiles)
        .map((t) => t.user_id as string)
    )
  );

  const [userProfiles, messageRows] = await Promise.all([
    supportTicketsRepository.findProfilesByIds(supabase, missingUserIds),
    supportTicketsRepository.listMessageTicketIds(supabase, ticketIds),
  ]);

  const profileMap = new Map(userProfiles.map((p) => [p.id, p]));
  const msgCountMap = new Map<string, number>();
  for (const m of messageRows) {
    msgCountMap.set(m.ticket_id, (msgCountMap.get(m.ticket_id) ?? 0) + 1);
  }

  return tickets.map((t) => {
    const embedded = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
    const profile = embedded || (t.user_id ? profileMap.get(t.user_id) : null);
    return mapTicketRow(t, profile, msgCountMap.get(t.id) ?? 0);
  });
}

export async function findSupportTicketById(
  supabase: SupabaseClient<Database>,
  idOrNumber: string
): Promise<SupportTicketItem | null> {
  const ticket = await supportTicketsRepository.findTicketByIdOrNumber(
    supabase,
    idOrNumber
  );
  if (!ticket) return null;

  const embedded = Array.isArray(ticket.profiles)
    ? ticket.profiles[0]
    : ticket.profiles;
  const profile =
    embedded ||
    (ticket.user_id
      ? await supportTicketsRepository.findProfileById(supabase, ticket.user_id)
      : null);

  return mapTicketRow(ticket, profile);
}

export async function createSupportTicketRecord(
  supabase: SupabaseClient<Database>,
  adminUserId: string,
  input: CreateSupportTicketInput
): Promise<{ success: true; ticketId: string; ticketNumber: string }> {
  const targetUserId =
    input.userId ||
    (await supportTicketsRepository.findProfileIdByEmail(
      supabase,
      input.userEmail
    ));

  const count = await supportTicketsRepository.countTickets(supabase);
  const nextNumber = `TK-${1001 + count}`;
  const nowIso = new Date().toISOString();

  const { data: newTicket, error } =
    await supportTicketsRepository.insertTicket(supabase, {
      ticket_number: nextNumber,
      user_id: targetUserId || null,
      subject: input.subject,
      description: input.description,
      category: input.category,
      priority: input.priority,
      status: "abierto",
      assigned_to: adminUserId,
      created_at: nowIso,
      updated_at: nowIso,
    });

  if (error) {
    throw new Error(`Error al crear ticket en Supabase: ${error.message}`);
  }

  await supportTicketsRepository.insertTicketMessage(supabase, {
    ticket_id: newTicket.id,
    sender_id: adminUserId,
    message: input.description,
    is_internal_note: false,
    created_at: nowIso,
  });

  return { success: true, ticketId: newTicket.id, ticketNumber: nextNumber };
}

export async function listTicketMessages(
  supabase: SupabaseClient<Database>,
  ticketId: string
): Promise<SupportTicketMessage[]> {
  const { data: messages, error } =
    await supportTicketsRepository.listTicketMessages(supabase, ticketId);

  if (error || !messages) return [];

  const senderIds = Array.from(
    new Set(messages.map((m) => m.sender_id).filter(Boolean))
  ) as string[];
  const senders = await supportTicketsRepository.findSendersByIds(
    supabase,
    senderIds
  );
  const senderMap = new Map(senders.map((s) => [s.id, s]));

  return messages.map((m) => {
    const sender = m.sender_id ? senderMap.get(m.sender_id) : null;
    return {
      id: m.id,
      ticketId: m.ticket_id,
      senderId: m.sender_id || "",
      senderName:
        sender?.full_name ||
        (m.is_internal_note ? "Agente de Soporte K’anPro" : "Usuario"),
      senderAvatar: sender?.avatar_url || "",
      message: m.message,
      isInternalNote: m.is_internal_note || false,
      createdAt: m.created_at
        ? new Date(m.created_at).toLocaleDateString("es-ES", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Reciente",
    };
  });
}

export async function appendTicketMessage(
  supabase: SupabaseClient<Database>,
  adminUserId: string,
  input: AddTicketMessageInput
): Promise<{ success: true }> {
  const nowIso = new Date().toISOString();

  const { error } = await supportTicketsRepository.insertTicketMessage(
    supabase,
    {
      ticket_id: input.ticketId,
      sender_id: adminUserId,
      message: input.message,
      is_internal_note: input.isInternalNote,
      created_at: nowIso,
    }
  );

  if (error) {
    throw new Error(`Error al guardar mensaje en Supabase: ${error.message}`);
  }

  const ticket = await supportTicketsRepository.findTicketSummary(
    supabase,
    input.ticketId
  );

  if (ticket) {
    const updates: Database["public"]["Tables"]["support_tickets"]["Update"] = {
      updated_at: nowIso,
      ...(ticket.status === "abierto" ? { status: "en_proceso" } : {}),
    };
    await supportTicketsRepository.updateTicket(
      supabase,
      input.ticketId,
      updates
    );

    if (!input.isInternalNote && ticket.user_id) {
      await supportTicketsRepository.insertSupportNotification(supabase, {
        userId: ticket.user_id,
        title: `Respuesta a Ticket ${ticket.ticket_number || ""}`,
        description:
          input.message.length > 100
            ? `${input.message.substring(0, 100)}...`
            : input.message,
        createdAt: nowIso,
      });
    }
  }

  return { success: true };
}

export async function changeTicketStatus(
  supabase: SupabaseClient<Database>,
  input: UpdateTicketStatusInput
): Promise<{ success: true }> {
  const updates: Database["public"]["Tables"]["support_tickets"]["Update"] = {
    status: input.newStatus,
    updated_at: new Date().toISOString(),
    ...(input.newPriority ? { priority: input.newPriority } : {}),
  };

  const { error } = await supportTicketsRepository.updateTicket(
    supabase,
    input.ticketId,
    updates
  );

  if (error) {
    throw new Error(`Error al actualizar estado del ticket: ${error.message}`);
  }

  return { success: true };
}

export async function searchSupportUsers(
  supabase: SupabaseClient<Database>,
  query: string
) {
  if (!query || query.trim().length < 2) return [];

  const sanitized = query.replace(/[(),]/g, " ").trim();
  if (sanitized.length < 2) return [];

  const { data: profiles, error } =
    await supportTicketsRepository.searchProfiles(
      supabase,
      sanitized.toLowerCase()
    );

  if (error || !profiles) return [];

  const companyIds = profiles
    .filter((p) => p.role === "company")
    .map((p) => p.id);
  const companies = await supportTicketsRepository.findCompanyCreditsByIds(
    supabase,
    companyIds
  );
  const companyMap = new Map(companies.map((c) => [c.id, c]));

  return profiles.map((p) => {
    const c = companyMap.get(p.id);
    return {
      id: p.id,
      name: c?.company_name || p.full_name || "Usuario K’anPro",
      email: p.email,
      role: (p.role as "candidate" | "company" | "admin") || "candidate",
      avatar: p.avatar_url || "",
      phone: p.whatsapp_number || "",
      isVerified: p.is_verified || false,
      creditsAvailable: c?.credits_available ?? 0,
    };
  });
}

export async function notifyUserFromSupport(
  supabase: SupabaseClient<Database>,
  input: SendDirectUserNotificationInput
): Promise<{ success: true }> {
  const { error } = await supportTicketsRepository.insertSupportNotification(
    supabase,
    {
      userId: input.userId,
      title: input.title,
      description: input.message,
    }
  );

  if (error) {
    throw new Error(`Error al enviar notificación en Supabase: ${error.message}`);
  }

  return { success: true };
}

export async function adjustCompanyCreditsBalance(
  supabase: SupabaseClient<Database>,
  input: AdjustCompanyCreditsInput
): Promise<{ success: true; newCredits: number }> {
  const { newAmount, error } =
    await supportTicketsRepository.adjustCompanyCreditsViaRpcOrFallback(
      supabase,
      input.companyId,
      input.creditAmount
    );

  if (error) {
    throw new Error(`Error al ajustar créditos en Supabase: ${error.message}`);
  }

  return { success: true, newCredits: newAmount };
}

export async function setUserVerificationStatus(
  supabase: SupabaseClient<Database>,
  input: QuickResetUserStatusInput
): Promise<{ success: true; isVerified: boolean }> {
  const { error } = await supportTicketsRepository.updateProfileVerification(
    supabase,
    input.userId,
    input.isVerified
  );

  if (error) {
    throw new Error(
      `Error al actualizar estado de verificación en Supabase: ${error.message}`
    );
  }

  return { success: true, isVerified: input.isVerified };
}

export async function listCompanyInvitationsForSupport(
  supabase: SupabaseClient<Database>,
  companyId: string
): Promise<SupportCompanyInvitation[]> {
  const { data, error } =
    await supportTicketsRepository.listCompanyInvitations(supabase, companyId);

  if (error || !data) return [];

  return data.map((inv) => ({
    id: inv.id,
    companyId: inv.company_id,
    employeeId: inv.employee_id,
    fullName: inv.full_name,
    email: inv.email,
    position: inv.position,
    status: inv.status,
    expiresAt: inv.expires_at,
    createdAt: inv.created_at,
    salary: inv.salary,
  }));
}

export async function renewEmployeeInvitationFromSupport(
  supabase: SupabaseClient<Database>,
  invitationId: string
) {
  const { data: inv, error: fetchErr } =
    await supportTicketsRepository.findInvitationById(supabase, invitationId);

  if (fetchErr || !inv) {
    throw new Error("Invitación no encontrada.");
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const newExpiry = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  ).toISOString();
  const nowIso = new Date().toISOString();

  const { error: updateErr } = await supportTicketsRepository.updateInvitation(
    supabase,
    invitationId,
    {
      token_hash: tokenHash,
      expires_at: newExpiry,
      status: "sent",
      updated_at: nowIso,
    }
  );

  if (updateErr) {
    throw new Error(
      `Error al extender vigencia de invitación: ${updateErr.message}`
    );
  }

  if (inv.company_id) {
    await supportTicketsRepository.insertSupportNotification(supabase, {
      userId: inv.company_id,
      title: "Invitación de colaborador extendida",
      description: `Soporte K'anPro extendió la vigencia de la invitación para ${inv.full_name || inv.email} por 7 días adicionales.`,
      createdAt: nowIso,
    });
  }

  return {
    success: true,
    expiresAt: newExpiry,
    rawToken,
    message: `Invitación renovada hasta el ${new Date(newExpiry).toLocaleDateString("es-ES")}`,
  };
}

export async function cancelEmployeeInvitationFromSupport(
  supabase: SupabaseClient<Database>,
  invitationId: string
): Promise<{ success: true }> {
  const { data: inv, error: fetchErr } =
    await supportTicketsRepository.findInvitationById(supabase, invitationId);

  if (fetchErr || !inv) {
    throw new Error("Invitación no encontrada.");
  }

  const nowIso = new Date().toISOString();

  const { error: updateErr } = await supportTicketsRepository.updateInvitation(
    supabase,
    invitationId,
    {
      status: "cancelled",
      updated_at: nowIso,
    }
  );

  if (updateErr) {
    throw new Error(`Error al cancelar la invitación: ${updateErr.message}`);
  }

  if (inv.employee_id) {
    await supportTicketsRepository.terminatePlaceholderEmployee(
      supabase,
      inv.employee_id,
      nowIso
    );
  }

  if (inv.company_id) {
    await supportTicketsRepository.insertSupportNotification(supabase, {
      userId: inv.company_id,
      title: "Invitación cancelada por soporte",
      description: `La invitación para ${inv.full_name || inv.email} ha sido cancelada por el equipo de soporte.`,
      createdAt: nowIso,
    });
  }

  return { success: true };
}

export async function rotateCompanyAttendanceKiosk(
  supabase: SupabaseClient<Database>,
  companyId: string
) {
  const nowIso = new Date().toISOString();
  const freshKioskToken = `KIO-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;

  const { data: company, error: compErr } =
    await supportTicketsRepository.findCompanyBasic(supabase, companyId);

  if (compErr || !company) {
    throw new Error("Empresa no encontrada.");
  }

  const { error: updateErr } =
    await supportTicketsRepository.touchCompanyUpdatedAt(
      supabase,
      companyId,
      nowIso
    );

  if (updateErr) {
    throw new Error(
      `Error al restablecer kiosco de asistencia: ${updateErr.message}`
    );
  }

  await supportTicketsRepository.insertSupportNotification(supabase, {
    userId: companyId,
    title: "Kiosco de asistencia QR restablecido",
    description: `El equipo de soporte ha generado una nueva rotación de credencial para el Kiosco Oficial de Checador (${freshKioskToken}). Por favor descargue el nuevo cartel de asistencia.`,
    createdAt: nowIso,
  });

  return {
    success: true,
    kioskToken: freshKioskToken,
    resetAt: nowIso,
  };
}

export async function buildCompanyFullDiagnostic(
  supabase: SupabaseClient<Database>,
  companyId: string
): Promise<CompanySupportDiagnosticResult> {
  const [
    companyRes,
    vacanciesRes,
    employeesRes,
    invitationsRes,
    attendanceRes,
  ] = await supportTicketsRepository.fetchCompanyDiagnosticRecords(
    supabase,
    companyId
  );

  if (companyRes.error) {
    throw new Error(
      `Error al obtener diagnóstico de empresa: ${companyRes.error.message}`
    );
  }

  return {
    company: companyRes.data,
    vacancies: vacanciesRes.data || [],
    employees: employeesRes.data || [],
    invitations: invitationsRes.data || [],
    attendance: (attendanceRes.data || []).map((att) => ({
      ...att,
      check_in: att.check_in_time,
    })),
  };
}
