import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import type { AdminPermissionKey } from "@/modules/admin/types/staff";

export { requireAdminAuth };

export type CompanyOwnerLinkType =
  | "owner_id"
  | "legacy_id"
  | "unlinked";

export interface CompanyDiagnosticAccess {
  canViewVerificationDocs: boolean;
  canManageUsers: boolean;
}

export interface CompanyDiagnosticProfile {
  id: string;
  ownerId: string | null;
  ownerLinkType: CompanyOwnerLinkType;
  companyName: string;
  legalName: string | null;
  rfc: string;
  industry: string;
  entityType: string | null;
  verificationStatus: "pending" | "approved" | "rejected" | "unverified";
  isVerified: boolean;
  creditsAvailable: number;
  subscriptionPlan: string;
  subscriptionStatus: string;
  corporateEmail: string | null;
  contactPhone: string | null;
  websiteUrl: string | null;
  fiscalAddress: string | null;
  addressDetails: string | null;
  imssPatronalRegistry: string | null;
  repseRegistry: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  userFullName: string | null;
  userEmail: string | null;
  userPhone: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyDiagnosticVacancy {
  id: string;
  title: string;
  category: string;
  location: string;
  modality: string;
  employmentType: string;
  status: "Activa" | "Pausada" | "Cerrada";
  isActive: boolean;
  applicationsCount: number;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  createdAt: string;
}

export interface CompanyDiagnosticEmployee {
  id: string;
  fullName: string;
  jobTitle: string;
  department: string | null;
  employeeCode: string | null;
  status: "pending" | "onboarding" | "active" | "suspended" | "terminated" | string;
  hireDate: string | null;
  avatarUrl: string | null;
}

export interface CompanyDiagnosticMember {
  userId: string;
  fullName: string;
  email: string | null;
  role: string;
  status: string;
  joinedAt: string;
}

export interface CompanyDiagnosticInvitation {
  id: string;
  email: string;
  fullName: string;
  position: string;
  status: "pending" | "accepted" | "expired" | "cancelled";
  contractType: string | null;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
}

export interface CompanyDiagnosticAttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  workDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  status: string;
  checkInMethod: string;
  delayMinutes: number;
  overtimeHours: number;
}

export interface CompanyDiagnosticAttendance {
  recentRecords: CompanyDiagnosticAttendanceRecord[];
  kioskConfigured: boolean;
  kioskQrCount: number;
  totalRecordsCount: number;
}

export interface CompanyDiagnosticTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyFullDiagnostic {
  access: CompanyDiagnosticAccess;
  company: CompanyDiagnosticProfile;
  vacancies: {
    list: CompanyDiagnosticVacancy[];
    totalCount: number;
    activeCount: number;
    pausedCount: number;
    closedCount: number;
    totalApplicationsCount: number;
  };
  team: {
    members: CompanyDiagnosticMember[];
    employees: CompanyDiagnosticEmployee[];
    invitations: CompanyDiagnosticInvitation[];
    activeEmployeesCount: number;
    pendingInvitationsCount: number;
  };
  attendance: CompanyDiagnosticAttendance;
  operations: {
    hasAuditDocuments: boolean;
    auditUrl: string | null;
  };
  support: {
    tickets: CompanyDiagnosticTicket[];
    openCount: number;
  };
}

function applyBoundedLimit<T>(query: T, maxRows: number): T {
  if (query && typeof (query as { limit?: unknown }).limit === "function") {
    return (query as unknown as { limit: (n: number) => T }).limit(maxRows);
  }
  return query;
}

export function maskFiscalIdentifier(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "SIN RFC REGISTRADO";
  if (trimmed.length <= 4) return "****";
  return `${"*".repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

function resolveAccessFlags(
  staff: {
    sub_role?: string;
    permissions?: AdminPermissionKey[];
  } | null
): CompanyDiagnosticAccess {
  const isSuperAdmin = staff?.sub_role === "super_admin";
  const perms = new Set<AdminPermissionKey>(staff?.permissions ?? []);
  return {
    canViewVerificationDocs: isSuperAdmin || perms.has("verify_documents"),
    canManageUsers: isSuperAdmin || perms.has("manage_users"),
  };
}

/**
 * Retrieves an administrative diagnostic view for a company account.
 * Enforces `manage_companies` as baseline, gates fiscal/document data on `verify_documents`,
 * gates owner/member user details on `manage_users`, and never exposes sensitive payroll,
 * contract, salary, CURP, NSS, or bank account fields.
 */
export async function getCompanyFullDiagnostic(
  companyId: string
): Promise<CompanyFullDiagnostic | null> {
  const auth = await requireAdminAuth({ requiredPermission: "manage_companies" });
  const access = resolveAccessFlags(auth.staff);
  const adminClient = createAdminClient();

  // 1. Fetch Company Profile strictly by company_profiles.id (never assume company_profiles.id === profiles.id)
  const { data: compProfile } = await adminClient
    .from("company_profiles")
    .select("*")
    .eq("id", companyId)
    .maybeSingle();

  if (!compProfile) {
    return null;
  }

  // Resolve owner without assuming company_profiles.id === profiles.id
  let resolvedOwnerId: string | null = compProfile.owner_id ?? null;
  let ownerLinkType: CompanyOwnerLinkType = resolvedOwnerId ? "owner_id" : "unlinked";
  let ownerProfile: {
    id: string;
    full_name: string | null;
    email: string | null;
    whatsapp_number: string | null;
    avatar_url: string | null;
    is_verified: boolean | null;
    role: string;
    created_at: string | null;
    updated_at: string | null;
  } | null = null;

  const ownerLookupId = resolvedOwnerId ?? companyId;
  const { data: candidateOwnerProfile } = await adminClient
    .from("profiles")
    .select(
      "id, full_name, email, whatsapp_number, avatar_url, is_verified, role, created_at, updated_at"
    )
    .eq("id", ownerLookupId)
    .maybeSingle();

  if (candidateOwnerProfile) {
    if (resolvedOwnerId) {
      ownerProfile = candidateOwnerProfile;
    } else if (candidateOwnerProfile.role === "company") {
      resolvedOwnerId = candidateOwnerProfile.id;
      ownerLinkType = "legacy_id";
      ownerProfile = candidateOwnerProfile;
    }
  }

  // 2. Fetch authorized company telemetry (no contracts, no payrolls, no employee salaries/PII)
  const [
    { data: rawVacancies, count: totalVacanciesCount },
    { data: rawEmployees },
    { data: rawMembers },
    { data: rawInvitations },
    { data: rawAttendance, count: totalAttendanceCount },
    { data: rawTickets },
    { count: auditDocsCount },
  ] = await Promise.all([
    applyBoundedLimit(
      adminClient
        .from("vacancies")
        .select(
          "id, title, category, location, modality, employment_type, status, is_active, salary_min, salary_max, currency, created_at",
          { count: "exact" }
        )
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      50
    ),
    applyBoundedLimit(
      adminClient
        .from("company_employees")
        .select(
          "id, full_name, job_title, department, employee_code, status, hire_date, avatar_url",
          { count: "exact" }
        )
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      100
    ),
    access.canManageUsers
      ? applyBoundedLimit(
          adminClient
            .from("company_members")
            .select("user_id, role, created_at")
            .eq("company_id", companyId)
            .order("created_at", { ascending: false }),
          50
        )
      : Promise.resolve({ data: [] as Array<{ user_id: string; role: string; created_at: string }> }),
    access.canManageUsers
      ? applyBoundedLimit(
          adminClient
            .from("employee_invitations")
            .select(
              "id, email, full_name, position, status, contract_type, expires_at, created_at, accepted_at",
              { count: "exact" }
            )
            .eq("company_id", companyId)
            .order("created_at", { ascending: false }),
          100
        )
      : Promise.resolve({ data: [] }),
    adminClient
      .from("company_attendance")
      .select("id, employee_id, work_date, check_in_time, check_out_time, status, check_in_method, delay_minutes, overtime_hours", { count: "exact" })
      .eq("company_id", companyId)
      .order("work_date", { ascending: false })
      .limit(25),
    resolvedOwnerId
      ? applyBoundedLimit(
          adminClient
            .from("support_tickets")
            .select(
              "id, ticket_number, subject, description, category, priority, status, created_at, updated_at",
              { count: "exact" }
            )
            .eq("user_id", resolvedOwnerId)
            .order("created_at", { ascending: false }),
          50
        )
      : Promise.resolve({ data: [] }),
    access.canViewVerificationDocs
      ? adminClient
          .from("profile_documents")
          .select("id", { count: "exact", head: true })
          .eq("company_id", companyId)
      : Promise.resolve({ count: 0 }),
  ]);

  // 2b. Resolve associated member profiles only when manage_users is granted
  const members: CompanyDiagnosticMember[] = [];
  if (access.canManageUsers && rawMembers && rawMembers.length > 0) {
    const memberUserIds = Array.from(new Set(rawMembers.map((m) => m.user_id)));
    const { data: memberProfiles } = await adminClient
      .from("profiles")
      .select("id, full_name, email, status")
      .in("id", memberUserIds);

    const profileMap = new Map(
      (memberProfiles ?? []).map((p) => [p.id, p])
    );

    for (const member of rawMembers) {
      const prof = profileMap.get(member.user_id);
      members.push({
        userId: member.user_id,
        fullName: prof?.full_name || "Usuario asociado",
        email: prof?.email || null,
        role: member.role,
        status: prof?.status || "active",
        joinedAt: member.created_at,
      });
    }
  }

  // 3. Applications count associated with those vacancies using exact count / bounded aggregation
  const vacancyList = rawVacancies || [];
  const vacancyIds = vacancyList.map((v) => v.id);
  const applicationsByVacancy: Record<string, number> = {};
  let totalApplicationsCount = 0;

  if (vacancyIds.length > 0) {
    const appCountProbe = adminClient
      .from("applications")
      .select("*", { count: "exact", head: true }) as unknown as {
      eq?: (col: string, val: string) => Promise<{ count?: number | null }>;
      in?: (
        col: string,
        vals: string[]
      ) => Promise<{ data?: Array<{ id?: string; vacancy_id: string }> | null; count?: number | null }>;
    };

    if (typeof appCountProbe.eq === "function") {
      const perVacancyCounts = await Promise.all(
        vacancyIds.map(async (vId) => {
          const { count } = await (
            adminClient
              .from("applications")
              .select("*", { count: "exact", head: true }) as unknown as {
              eq: (col: string, val: string) => Promise<{ count?: number | null }>;
            }
          ).eq("vacancy_id", vId);
          return { vId, count: count ?? 0 };
        })
      );
      for (const item of perVacancyCounts) {
        applicationsByVacancy[item.vId] = item.count;
        totalApplicationsCount += item.count;
      }
    } else if (typeof appCountProbe.in === "function") {
      const { data: rawApps, count } = await appCountProbe.in("vacancy_id", vacancyIds);
      if (rawApps) {
        totalApplicationsCount = count ?? rawApps.length;
        rawApps.forEach((app) => {
          applicationsByVacancy[app.vacancy_id] =
            (applicationsByVacancy[app.vacancy_id] || 0) + 1;
        });
      }
    }
  }

  // 4. Calculate vacancy metrics
  let activeCount = 0;
  let pausedCount = 0;
  let closedCount = 0;

  const formattedVacancies: CompanyDiagnosticVacancy[] = vacancyList.map((v) => {
    const statusLower = (v.status || "").toLowerCase().trim();
    let normalizedStatus: "Activa" | "Pausada" | "Cerrada";

    if (statusLower === "cerrada" || statusLower === "closed") {
      normalizedStatus = "Cerrada";
      closedCount++;
    } else if (
      statusLower === "pausada" ||
      statusLower === "paused" ||
      (!v.is_active && statusLower !== "cerrada")
    ) {
      normalizedStatus = "Pausada";
      pausedCount++;
    } else {
      normalizedStatus = "Activa";
      activeCount++;
    }

    return {
      id: v.id,
      title: v.title,
      category: v.category,
      location: v.location,
      modality: v.modality,
      employmentType: v.employment_type,
      status: normalizedStatus,
      isActive: v.is_active,
      applicationsCount: applicationsByVacancy[v.id] || 0,
      salaryMin: v.salary_min,
      salaryMax: v.salary_max,
      currency: v.currency,
      createdAt: v.created_at,
    };
  });

  // 5. Employees & Invitations mapping (sanitized: no salaries, no personal contact PII)
  const employees: CompanyDiagnosticEmployee[] = (rawEmployees || []).map((emp) => ({
    id: emp.id,
    fullName: emp.full_name,
    jobTitle: emp.job_title,
    department: emp.department,
    employeeCode: emp.employee_code,
    status: emp.status,
    hireDate: emp.hire_date,
    avatarUrl: emp.avatar_url,
  }));

  const activeEmployeesCount = employees.filter((e) => e.status === "active").length;

  const nowMs = Date.now();
  const invitations: CompanyDiagnosticInvitation[] = (rawInvitations || []).map((inv) => {
    let status: "pending" | "accepted" | "expired" | "cancelled" = "pending";
    const rawStatus = (inv.status || "").toLowerCase().trim();

    if (rawStatus === "accepted") {
      status = "accepted";
    } else if (rawStatus === "cancelled" || rawStatus === "canceled") {
      status = "cancelled";
    } else if (rawStatus === "expired" || new Date(inv.expires_at).getTime() < nowMs) {
      status = "expired";
    } else {
      status = "pending";
    }

    return {
      id: inv.id,
      email: inv.email,
      fullName: inv.full_name,
      position: inv.position,
      status,
      contractType: inv.contract_type,
      expiresAt: inv.expires_at,
      createdAt: inv.created_at,
      acceptedAt: inv.accepted_at,
    };
  });

  const pendingInvitationsCount = invitations.filter((inv) => inv.status === "pending").length;

  // 6. Attendance mapping
  const employeeNameMap = new Map<string, string>();
  employees.forEach((e) => employeeNameMap.set(e.id, e.fullName));

  let kioskQrCount = 0;
  const recentAttendance: CompanyDiagnosticAttendanceRecord[] = (rawAttendance || []).map((rec) => {
    const methodLower = (rec.check_in_method || "").toLowerCase();
    if (methodLower.includes("qr") || methodLower.includes("kiosk")) {
      kioskQrCount++;
    }
    return {
      id: rec.id,
      employeeId: rec.employee_id,
      employeeName: employeeNameMap.get(rec.employee_id) || "Colaborador",
      workDate: rec.work_date,
      checkInTime: rec.check_in_time,
      checkOutTime: rec.check_out_time,
      status: rec.status,
      checkInMethod: rec.check_in_method || "manual",
      delayMinutes: rec.delay_minutes || 0,
      overtimeHours: rec.overtime_hours || 0,
    };
  });

  const hasBranchConfigs = Boolean(
    compProfile.branch_addresses &&
      (Array.isArray(compProfile.branch_addresses)
        ? (compProfile.branch_addresses as unknown[]).length > 0
        : Object.keys(compProfile.branch_addresses as object).length > 0)
  );

  const kioskConfigured = hasBranchConfigs || kioskQrCount > 0;

  // 7. Support tickets
  const ticketList = rawTickets || [];
  const formattedTickets: CompanyDiagnosticTicket[] = ticketList.map((t) => ({
    id: t.id,
    ticketNumber: t.ticket_number,
    subject: t.subject,
    description: t.description,
    category: t.category,
    priority: t.priority,
    status: t.status,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  }));

  const openTicketsCount = formattedTickets.filter(
    (t) => t.status === "abierto" || t.status === "en_proceso" || t.status === "en_progreso"
  ).length;

  // 8. Build final profile object with strict RBAC gating on fiscal & user PII fields
  const rawVerificationStatus = compProfile.verification_status || null;
  const isVerified =
    rawVerificationStatus === "approved" ||
    Boolean(ownerProfile?.is_verified);

  const verificationStatus: "pending" | "approved" | "rejected" | "unverified" =
    rawVerificationStatus === "approved"
      ? "approved"
      : rawVerificationStatus === "rejected"
      ? "rejected"
      : rawVerificationStatus === "pending"
      ? "pending"
      : isVerified
      ? "approved"
      : "unverified";

  const companyDiagnosticProfile: CompanyDiagnosticProfile = {
    id: companyId,
    ownerId: resolvedOwnerId,
    ownerLinkType,
    companyName: compProfile.company_name || "Empresa sin razón social",
    legalName: compProfile.legal_name || null,
    rfc: access.canViewVerificationDocs
      ? compProfile.rfc || "SIN RFC REGISTRADO"
      : maskFiscalIdentifier(compProfile.rfc),
    industry: compProfile.industry || "Turismo y Servicios",
    entityType: compProfile.entity_type || null,
    verificationStatus,
    isVerified,
    creditsAvailable: compProfile.credits_available ?? 0,
    subscriptionPlan: compProfile.subscription_plan || "Gratuito",
    subscriptionStatus: compProfile.subscription_status || "active",
    corporateEmail: compProfile.corporate_email || null,
    contactPhone: compProfile.contact_phone || null,
    websiteUrl: compProfile.website_url || null,
    fiscalAddress: access.canViewVerificationDocs
      ? compProfile.fiscal_address || null
      : null,
    addressDetails: access.canViewVerificationDocs
      ? compProfile.address_details || null
      : null,
    imssPatronalRegistry: access.canViewVerificationDocs
      ? compProfile.imss_patronal_registry || null
      : null,
    repseRegistry: access.canViewVerificationDocs
      ? compProfile.repse_registry || null
      : null,
    logoUrl: compProfile.logo_url || null,
    bannerUrl: compProfile.banner_url || null,
    userFullName: access.canManageUsers ? ownerProfile?.full_name || null : null,
    userEmail: access.canManageUsers ? ownerProfile?.email || null : null,
    userPhone: access.canManageUsers ? ownerProfile?.whatsapp_number || null : null,
    createdAt: compProfile.created_at || new Date().toISOString(),
    updatedAt: compProfile.updated_at || new Date().toISOString(),
  };

  return {
    access,
    company: companyDiagnosticProfile,
    vacancies: {
      list: formattedVacancies,
      totalCount: totalVacanciesCount ?? formattedVacancies.length,
      activeCount,
      pausedCount,
      closedCount,
      totalApplicationsCount,
    },
    team: {
      members,
      employees,
      invitations,
      activeEmployeesCount,
      pendingInvitationsCount,
    },
    attendance: {
      recentRecords: recentAttendance,
      kioskConfigured,
      kioskQrCount,
      totalRecordsCount: totalAttendanceCount || recentAttendance.length,
    },
    operations: {
      hasAuditDocuments: access.canViewVerificationDocs && (auditDocsCount || 0) > 0,
      auditUrl: access.canViewVerificationDocs
        ? `/dashboard/admin/verifications/${companyId}`
        : null,
    },
    support: {
      tickets: formattedTickets,
      openCount: openTicketsCount,
    },
  };
}
