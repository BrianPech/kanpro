import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export type SupportTicketRow =
  Database["public"]["Tables"]["support_tickets"]["Row"];

export interface TicketProfileRelation {
  id: string;
  full_name: string;
  email: string;
  role: Database["public"]["Enums"]["user_role"];
  avatar_url: string | null;
  whatsapp_number: string;
}

export type SupportTicketWithProfile = SupportTicketRow & {
  profiles?: TicketProfileRelation | TicketProfileRelation[] | null;
};

const TICKET_WITH_PROFILE_SELECT =
  "*, profiles!support_tickets_user_id_fkey ( id, full_name, email, role, avatar_url, whatsapp_number )";

export const supportTicketsRepository = {
  async listTicketsWithProfiles(
    supabase: SupabaseClient<Database>
  ): Promise<SupportTicketWithProfile[]> {
    const { data, error } = await supabase
      .from("support_tickets")
      .select(TICKET_WITH_PROFILE_SELECT)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as unknown as SupportTicketWithProfile[];
  },

  async findProfilesByIds(
    supabase: SupabaseClient<Database>,
    userIds: string[]
  ): Promise<TicketProfileRelation[]> {
    if (userIds.length === 0) return [];
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, avatar_url, whatsapp_number")
      .in("id", userIds);
    return (data ?? []) as TicketProfileRelation[];
  },

  async listMessageTicketIds(
    supabase: SupabaseClient<Database>,
    ticketIds: string[]
  ): Promise<Array<{ ticket_id: string }>> {
    if (ticketIds.length === 0) return [];
    const { data } = await supabase
      .from("support_ticket_messages")
      .select("ticket_id")
      .in("ticket_id", ticketIds);
    return data ?? [];
  },

  async findTicketByIdOrNumber(
    supabase: SupabaseClient<Database>,
    idOrNumber: string
  ): Promise<SupportTicketWithProfile | null> {
    const { data: byId } = await supabase
      .from("support_tickets")
      .select(TICKET_WITH_PROFILE_SELECT)
      .eq("id", idOrNumber)
      .maybeSingle();

    if (byId) return byId as unknown as SupportTicketWithProfile;

    const { data: byNum } = await supabase
      .from("support_tickets")
      .select(TICKET_WITH_PROFILE_SELECT)
      .eq("ticket_number", idOrNumber)
      .maybeSingle();

    return (byNum as unknown as SupportTicketWithProfile) ?? null;
  },

  async findProfileById(
    supabase: SupabaseClient<Database>,
    userId: string
  ): Promise<TicketProfileRelation | null> {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, avatar_url, whatsapp_number")
      .eq("id", userId)
      .maybeSingle();
    return (data as TicketProfileRelation | null) ?? null;
  },

  async findProfileIdByEmail(
    supabase: SupabaseClient<Database>,
    email: string
  ): Promise<string | undefined> {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();
    return data?.id;
  },

  async countTickets(supabase: SupabaseClient<Database>): Promise<number> {
    const { count } = await supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true });
    return count ?? 0;
  },

  async insertTicket(
    supabase: SupabaseClient<Database>,
    payload: Database["public"]["Tables"]["support_tickets"]["Insert"]
  ) {
    return supabase.from("support_tickets").insert(payload).select().single();
  },

  async insertTicketMessage(
    supabase: SupabaseClient<Database>,
    payload: Database["public"]["Tables"]["support_ticket_messages"]["Insert"]
  ) {
    return supabase.from("support_ticket_messages").insert(payload);
  },

  async listTicketMessages(
    supabase: SupabaseClient<Database>,
    ticketId: string
  ) {
    return supabase
      .from("support_ticket_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });
  },

  async findSendersByIds(
    supabase: SupabaseClient<Database>,
    senderIds: string[]
  ) {
    if (senderIds.length === 0) return [];
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, role")
      .in("id", senderIds);
    return data ?? [];
  },

  async findTicketSummary(
    supabase: SupabaseClient<Database>,
    ticketId: string
  ) {
    const { data } = await supabase
      .from("support_tickets")
      .select("user_id, status, ticket_number")
      .eq("id", ticketId)
      .single();
    return data;
  },

  async updateTicket(
    supabase: SupabaseClient<Database>,
    ticketId: string,
    updates: Database["public"]["Tables"]["support_tickets"]["Update"]
  ) {
    return supabase.from("support_tickets").update(updates).eq("id", ticketId);
  },

  async insertSupportNotification(
    supabase: SupabaseClient<Database>,
    params: {
      userId: string;
      title: string;
      description: string;
      createdAt?: string;
    }
  ) {
    return supabase.from("notifications").insert({
      user_id: params.userId,
      type: "support_alert",
      title: params.title,
      description: params.description,
      is_read: false,
      created_at: params.createdAt ?? new Date().toISOString(),
    });
  },

  async searchProfiles(
    supabase: SupabaseClient<Database>,
    cleanQuery: string
  ) {
    return supabase
      .from("profiles")
      .select(
        "id, full_name, email, role, avatar_url, whatsapp_number, is_verified"
      )
      .or(
        `email.ilike.%${cleanQuery}%,full_name.ilike.%${cleanQuery}%,whatsapp_number.ilike.%${cleanQuery}%`
      )
      .limit(8);
  },

  async findCompanyCreditsByIds(
    supabase: SupabaseClient<Database>,
    companyIds: string[]
  ) {
    if (companyIds.length === 0) return [];
    const { data } = await supabase
      .from("company_profiles")
      .select("id, company_name, credits_available")
      .in("id", companyIds);
    return data ?? [];
  },

  async adjustCompanyCreditsViaRpcOrFallback(
    supabase: SupabaseClient<Database>,
    companyId: string,
    creditAmount: number
  ): Promise<{ newAmount: number; error: { message: string } | null }> {
    let newAmount: number | null = null;
    let updateError: { message: string } | null = null;

    if (typeof (supabase as unknown as { rpc?: unknown }).rpc === "function") {
      const rpcRes = await (
        supabase as unknown as {
          rpc: (
            fn: string,
            args: Record<string, unknown>
          ) => Promise<{
            data: number | null;
            error: { message: string; code?: string } | null;
          }>;
        }
      ).rpc("adjust_company_credits", {
        p_company_id: companyId,
        p_amount: creditAmount,
      });

      if (!rpcRes.error && rpcRes.data !== null) {
        newAmount = rpcRes.data;
      } else if (rpcRes.error && rpcRes.error.code !== "PGRST202") {
        updateError = rpcRes.error;
      }
    }

    if (newAmount === null && !updateError) {
      const { data: currentCompany, error: fetchErr } = await supabase
        .from("company_profiles")
        .select("credits_available")
        .eq("id", companyId)
        .maybeSingle();

      if (fetchErr) {
        throw new Error(`Error al consultar créditos: ${fetchErr.message}`);
      }

      const current = currentCompany?.credits_available ?? 0;
      newAmount = Math.max(0, current + creditAmount);

      const { error } = await supabase
        .from("company_profiles")
        .update({
          credits_available: newAmount,
          updated_at: new Date().toISOString(),
        })
        .eq("id", companyId);

      if (error) {
        updateError = error;
      }
    }

    return { newAmount: newAmount ?? 0, error: updateError };
  },

  async updateProfileVerification(
    supabase: SupabaseClient<Database>,
    userId: string,
    isVerified: boolean
  ) {
    return supabase
      .from("profiles")
      .update({ is_verified: isVerified })
      .eq("id", userId);
  },

  async listCompanyInvitations(
    supabase: SupabaseClient<Database>,
    companyId: string
  ) {
    return supabase
      .from("employee_invitations")
      .select(
        "id, company_id, employee_id, full_name, email, position, status, expires_at, created_at, salary"
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false });
  },

  async findInvitationById(
    supabase: SupabaseClient<Database>,
    invitationId: string
  ) {
    return supabase
      .from("employee_invitations")
      .select("id, company_id, employee_id, full_name, email")
      .eq("id", invitationId)
      .maybeSingle();
  },

  async updateInvitation(
    supabase: SupabaseClient<Database>,
    invitationId: string,
    updates: Database["public"]["Tables"]["employee_invitations"]["Update"]
  ) {
    return supabase
      .from("employee_invitations")
      .update(updates)
      .eq("id", invitationId);
  },

  async terminatePlaceholderEmployee(
    supabase: SupabaseClient<Database>,
    employeeId: string,
    updatedAt: string
  ) {
    return supabase
      .from("company_employees")
      .update({
        status: "terminated",
        termination_reason: "Invitación cancelada por soporte administrativo",
        updated_at: updatedAt,
      })
      .eq("id", employeeId);
  },

  async findCompanyBasic(
    supabase: SupabaseClient<Database>,
    companyId: string
  ) {
    return supabase
      .from("company_profiles")
      .select("id, company_name")
      .eq("id", companyId)
      .maybeSingle();
  },

  async touchCompanyUpdatedAt(
    supabase: SupabaseClient<Database>,
    companyId: string,
    updatedAt: string
  ) {
    return supabase
      .from("company_profiles")
      .update({ updated_at: updatedAt })
      .eq("id", companyId);
  },

  async fetchCompanyDiagnosticRecords(
    supabase: SupabaseClient<Database>,
    companyId: string
  ) {
    return Promise.all([
      supabase
        .from("company_profiles")
        .select("*")
        .eq("id", companyId)
        .maybeSingle(),
      supabase.from("vacancies").select("*").eq("company_id", companyId),
      supabase
        .from("company_employees")
        .select("*")
        .eq("company_id", companyId),
      supabase
        .from("employee_invitations")
        .select("*")
        .eq("company_id", companyId),
      supabase
        .from("company_attendance")
        .select("*")
        .eq("company_id", companyId),
    ]);
  },
};
