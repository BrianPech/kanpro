import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import type {
  BranchGeofenceInput,
} from "../schemas/settings.schema";
import {
  normalizeCompanyUsageMode,
  type CompanyUsageMode,
} from "../config/usage-mode";
import { getSubscriptionPlan } from "@/config/subscriptions";

export interface CompanyInvoiceRecord {
  id: string;
  company_id: string;
  plan_name: string;
  amount: number;
  currency: string;
  status: string;
  payment_method: string | null;
  created_at: string;
}

export interface UpdateSubscriptionPlanResult {
  success: boolean;
  plan: "basic" | "pro" | "enterprise";
  planPrice: number;
  featuredAllowance: number;
}

export interface CompanySettingsModalSnapshot {
  companyId: string;
  account: {
    id: string;
    name: string;
    email: string;
    phone: string;
  };
  company: {
    subscriptionPlan: string;
    subscriptionStatus: string;
    subscriptionPeriodEnd: string | null;
    featuredVacanciesAllowance: number | null;
    featuredVacanciesUsed: number;
    rfc: string;
    legalName: string;
    entityType: string;
    fiscalAddress: string;
    corporateEmail: string;
    verificationStatus: string | null;
    leaveApprovalConfig: unknown;
    payrollImpactConfig: unknown;
    usageMode: unknown;
  } | null;
  invoices: CompanyInvoiceRecord[];
}

export class CompanySettingsService {
  /**
   * Pausa o reactiva todas las vacantes de la empresa (control de reclutamiento global).
   */
  static async toggleGlobalRecruitment(
    supabase: SupabaseClient<Database>,
    companyId: string,
    pause: boolean
  ): Promise<{ success: boolean }> {
    const { error } = await supabase
      .from("vacancies")
      .update({ is_active: !pause })
      .eq("company_id", companyId);

    if (error) {
      console.error("Error toggling global recruitment:", error);
      throw new Error("No se pudo actualizar el estado de reclutamiento.");
    }

    return { success: true };
  }

  /**
   * Actualiza el canal preferido de contacto (WhatsApp, Teléfono o Bandeja interna).
   */
  static async updateContactChannel(
    supabase: SupabaseClient<Database>,
    companyId: string,
    channel: string
  ): Promise<{ success: boolean }> {
    const { error } = await supabase
      .from("company_profiles")
      .update({ contact_channel: channel, updated_at: new Date().toISOString() })
      .eq("id", companyId);

    if (error) {
      console.error("Error updating contact channel:", error);
      throw new Error("No se pudo actualizar el canal de contacto preferido.");
    }

    return { success: true };
  }

  /**
   * Actualiza el teléfono de contacto corporativo y sincroniza el WhatsApp del titular.
   */
  static async updateAccountPhone(
    supabase: SupabaseClient<Database>,
    userId: string,
    companyId: string,
    phone: string
  ): Promise<{ success: boolean; phone: string }> {
    const cleanPhone = phone.trim();
    const now = new Date().toISOString();

    const { error: companyErr } = await supabase
      .from("company_profiles")
      .update({ contact_phone: cleanPhone, updated_at: now })
      .eq("id", companyId);

    if (companyErr) {
      console.error("Error updating company contact_phone:", companyErr);
      throw new Error("No se pudo guardar el teléfono de contacto de la empresa.");
    }

    const { error: profileErr } = await supabase
      .from("profiles")
      .update({ whatsapp_number: cleanPhone, updated_at: now })
      .eq("id", userId);

    if (profileErr) {
      console.warn("Warning syncing profile whatsapp_number:", profileErr.message);
    }

    return { success: true, phone: cleanPhone };
  }

  /**
   * Actualiza el plan de suscripción de la empresa, calcula vigencia y genera factura contable.
   * Los planes de pago ("pro" | "enterprise") requieren un ID de transacción verificado.
   */
  static async updateSubscriptionPlan(
    supabase: SupabaseClient<Database>,
    companyId: string,
    plan: "basic" | "pro" | "enterprise",
    options?: { verifiedTransactionId?: string }
  ): Promise<UpdateSubscriptionPlanResult> {
    const verifiedTransactionId = options?.verifiedTransactionId?.trim();

    if (plan !== "basic" && !verifiedTransactionId) {
      throw new Error(
        "No se permite activar planes de pago sin un ID de transacción verificado por el proveedor de pagos."
      );
    }

    const planConfig = getSubscriptionPlan(plan);
    const featuredAllowance = planConfig.featuredVacanciesAllowance;
    const planPrice = planConfig.price;
    const planName = planConfig.name;

    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + 30);

    if (plan === "basic" && typeof supabase.rpc === "function") {
      const { error: rpcErr } = await supabase.rpc("downgrade_company_to_basic", {
        p_company_id: companyId,
      });
      if (rpcErr) {
        console.error("Error downgrading subscription plan via RPC:", rpcErr);
        throw new Error("No se pudo actualizar el plan de suscripción.");
      }
      return {
        success: true,
        plan,
        planPrice,
        featuredAllowance,
      };
    }

    const { error: updateErr } = await supabase
      .from("company_profiles")
      .update({
        subscription_plan: plan,
        subscription_status: "active",
        subscription_period_end: periodEnd.toISOString(),
        featured_vacancies_allowance: featuredAllowance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);

    if (updateErr) {
      console.error("Error updating subscription plan:", updateErr);
      throw new Error("No se pudo actualizar el plan de suscripción.");
    }

    // Registrar factura contable como 'paid' únicamente si existe una transacción de pago verificada
    if (planPrice > 0 && verifiedTransactionId) {
      await supabase.from("company_invoices").insert({
        company_id: companyId,
        plan_name: planName,
        amount: planPrice,
        currency: "MXN",
        status: "paid",
        payment_method: `Transacción Verificada (${verifiedTransactionId})`,
        external_transaction_id: verifiedTransactionId,
      });
    }

    return {
      success: true,
      plan,
      planPrice,
      featuredAllowance,
    };
  }

  /**
   * Consulta el historial de facturas y recibos de suscripción de la empresa.
   */
  static async getCompanyInvoices(
    supabase: SupabaseClient<Database>,
    companyId: string
  ): Promise<CompanyInvoiceRecord[]> {
    const { data, error } = await supabase
      .from("company_invoices")
      .select("*")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching company invoices:", error);
      return [];
    }

    return (data || []) as unknown as CompanyInvoiceRecord[];
  }

  /**
   * Guarda las sucursales del centro de trabajo con sus coordenadas GPS y radio de geocercas.
   */
  static async updateCompanyBranches(
    supabase: SupabaseClient<Database>,
    companyId: string,
    branches: BranchGeofenceInput[]
  ): Promise<{ success: boolean; count: number; branches: BranchGeofenceInput[] }> {
    const { error } = await supabase
      .from("company_profiles")
      .update({
        branch_addresses: branches as unknown as Json,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);

    if (error) {
      console.error("Error updating company branches:", error);
      throw new Error("No se pudo actualizar la configuración de sucursales.");
    }

    return {
      success: true,
      count: branches.length,
      branches,
    };
  }

  /**
   * Obtiene la lista de sucursales configuradas para la empresa.
   */
  static async getCompanyBranches(
    supabase: SupabaseClient<Database>,
    companyId: string
  ): Promise<BranchGeofenceInput[]> {
    const { data, error } = await supabase
      .from("company_profiles")
      .select("branch_addresses, company_name, fiscal_address, address_details")
      .eq("id", companyId)
      .maybeSingle();

    if (error || !data) {
      return [];
    }

    if (Array.isArray(data.branch_addresses) && data.branch_addresses.length > 0) {
      return data.branch_addresses as unknown as BranchGeofenceInput[];
    }

    // Si no tiene sucursales registradas, construir sucursal matriz por defecto
    const defaultAddress = data.address_details || data.fiscal_address || "Dirección no registrada";
    return [
      {
        branchName: `Matriz - ${data.company_name || "Oficina Central"}`,
        address: defaultAddress,
        latitude: 20.6296,
        longitude: -87.0739,
        radiusMeters: 150,
      },
    ];
  }

  /**
   * Actualiza la configuración unificada de reglas de trabajo (payroll_impact_config)
   * y opcionalmente el modo de aprobación de permisos (leave_approval_config).
   */
  static async updateWorkRulesConfig(
    supabase: SupabaseClient<Database>,
    companyId: string,
    payrollImpactConfig: Json,
    leaveApprovalMode?: "single_step" | "two_step"
  ): Promise<void> {
    const payload: Database["public"]["Tables"]["company_profiles"]["Update"] = {
      payroll_impact_config: payrollImpactConfig,
    };
    if (leaveApprovalMode) {
      payload.leave_approval_config = { approvalMode: leaveApprovalMode };
    }

    const { error } = await supabase
      .from("company_profiles")
      .update(payload)
      .eq("id", companyId);

    if (error) {
      throw new Error(error.message || "No se pudo guardar la configuración de reglas de la empresa.");
    }
  }

  /**
   * Actualiza el modo de uso de la plataforma de la empresa ('operativa' | 'laboral').
   */
  static async updateUsageMode(
    supabase: SupabaseClient<Database>,
    companyId: string,
    usageMode: CompanyUsageMode
  ): Promise<{ success: boolean; usageMode: CompanyUsageMode }> {
    const { error } = await supabase
      .from("company_profiles")
      .update({
        usage_mode: usageMode,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);

    if (error) {
      console.error("Error updating company usage_mode:", error);
      throw new Error("No se pudo actualizar el modo de uso de la empresa.");
    }

    return { success: true, usageMode };
  }

  /**
   * Obtiene el snapshot completo de cuenta, empresa y facturas para el modal de configuración.
   */
  static async getSettingsSnapshot(
    supabase: SupabaseClient<Database>,
    userId: string,
    companyId: string,
    fallback: { email?: string | null; fullName?: string | null; phone?: string | null } = {}
  ): Promise<CompanySettingsModalSnapshot> {
    const [profileRes, companyRes, invoicesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, email, whatsapp_number")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("company_profiles")
        .select(
          "id, company_name, legal_name, rfc, entity_type, fiscal_address, corporate_email, contact_phone, verification_status, subscription_plan, subscription_status, subscription_period_end, featured_vacancies_allowance, featured_vacancies_used, leave_approval_config, payroll_impact_config, usage_mode"
        )
        .eq("id", companyId)
        .maybeSingle(),
      supabase
        .from("company_invoices")
        .select("id, company_id, plan_name, amount, currency, status, payment_method, created_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
    ]);

    const comp = companyRes.data;
    const resolvedCompanyId = comp?.id || companyId;
    const resolvedPhone =
      comp?.contact_phone ||
      profileRes.data?.whatsapp_number ||
      fallback.phone ||
      "";

    const invoices: CompanyInvoiceRecord[] = (invoicesRes.data ?? []).map((inv) => ({
      id: inv.id,
      company_id: inv.company_id,
      plan_name: inv.plan_name || "Plan K'anPro",
      amount: Number(inv.amount) || 0,
      currency: inv.currency || "MXN",
      status: inv.status || "PAGADO",
      payment_method: inv.payment_method ?? "Tarjeta / SPEI",
      created_at: inv.created_at || new Date().toISOString(),
    }));

    return {
      companyId: resolvedCompanyId,
      account: {
        id: userId,
        name:
          comp?.company_name ||
          profileRes.data?.full_name ||
          fallback.fullName ||
          "Mi Empresa",
        email:
          comp?.corporate_email ||
          fallback.email ||
          profileRes.data?.email ||
          "",
        phone: resolvedPhone,
      },
      company: comp
        ? {
            subscriptionPlan: comp.subscription_plan || "basic",
            subscriptionStatus: comp.subscription_status || "active",
            subscriptionPeriodEnd: comp.subscription_period_end || null,
            featuredVacanciesAllowance: comp.featured_vacancies_allowance ?? null,
            featuredVacanciesUsed: comp.featured_vacancies_used ?? 0,
            rfc: comp.rfc || "",
            legalName: comp.legal_name || comp.company_name || "",
            entityType: comp.entity_type || "",
            fiscalAddress: comp.fiscal_address || "",
            corporateEmail: comp.corporate_email || fallback.email || "",
            verificationStatus: comp.verification_status || null,
            leaveApprovalConfig: comp.leave_approval_config ?? null,
            payrollImpactConfig: comp.payroll_impact_config ?? null,
            usageMode: comp.usage_mode ?? null,
          }
        : null,
      invoices,
    };
  }

  /**
   * Carga los datos iniciales de la página de configuración general de la empresa.
   */
  static async getSettingsPageData(
    supabase: SupabaseClient<Database>,
    companyId: string,
    userEmail: string
  ) {
    const [profileRes, vacanciesRes, invoicesRes] = await Promise.all([
      supabase
        .from("company_profiles")
        .select("*")
        .eq("id", companyId)
        .maybeSingle(),
      supabase
        .from("vacancies")
        .select("id, is_active")
        .eq("company_id", companyId),
      supabase
        .from("company_invoices")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
    ]);

    const p = profileRes.data;
    const vacancies = vacanciesRes.data;
    const invoices = invoicesRes.data ?? [];

    const hasVacancies = Boolean(vacancies && vacancies.length > 0);
    const hasActiveVacancies = Boolean(vacancies && vacancies.some((v) => v.is_active));
    const initialPauseState = hasVacancies ? !hasActiveVacancies : false;

    const initialProfile = {
      id: companyId,
      company_name: p?.company_name || "Mi Empresa",
      credits_available: p?.credits_available ?? 0,
      contact_channel: p?.contact_channel || "whatsapp",
      logo_url: p?.logo_url || null,
      description: p?.description || null,
      phone: p?.contact_phone || null,
      company_size: p?.company_size || null,
      industry: p?.industry || null,
      website_or_linkedin: p?.website_url || null,
      whatsapp_number: p?.contact_phone || "",
      subscription_plan: p?.subscription_plan || "basic",
      subscription_status: p?.subscription_status || "active",
      subscription_period_end: p?.subscription_period_end || null,
      featured_vacancies_allowance: p?.featured_vacancies_allowance ?? 0,
      featured_vacancies_used: p?.featured_vacancies_used ?? 0,
      rfc: p?.rfc || null,
      legal_name: p?.legal_name || null,
      entity_type: p?.entity_type || null,
      fiscal_address: p?.fiscal_address || null,
      corporate_email: p?.corporate_email || userEmail || null,
      verification_status: p?.verification_status || null,
      usage_mode: normalizeCompanyUsageMode(p?.usage_mode),
    };

    return { initialProfile, initialPauseState, initialInvoices: invoices };
  }

  /**
   * Carga las reglas laborales y el modo de aprobación de permisos para la página de Reglas.
   */
  static async getWorkRulesPageData(
    supabase: SupabaseClient<Database>,
    companyId: string
  ): Promise<{
    payrollImpactConfig: unknown;
    leaveApprovalMode: "single_step" | "two_step";
  }> {
    const { data: profile } = await supabase
      .from("company_profiles")
      .select("payroll_impact_config, leave_approval_config")
      .eq("id", companyId)
      .maybeSingle();

    const cfg = profile?.leave_approval_config;
    const leaveApprovalMode =
      cfg &&
      typeof cfg === "object" &&
      (cfg as { approvalMode?: string }).approvalMode === "two_step"
        ? "two_step"
        : "single_step";

    return {
      payrollImpactConfig: profile?.payroll_impact_config ?? null,
      leaveApprovalMode,
    };
  }
}
