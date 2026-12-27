import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import type { AdminPermissionKey, AdminSubRole } from "@/modules/admin/types/staff";
import {
  calculateDeltaPercent,
  type ResolvedDateWindow,
} from "@/modules/admin/schemas/overview.schema";

export interface SectionResult<T> {
  data: T;
  error: string | null;
}

export interface KpiMetric {
  id: "companies" | "users" | "vacancies" | "applications";
  total: number;
  periodCount: number;
  previousPeriodCount: number;
  deltaPercent: number | null;
  breakdown?: {
    candidates: number;
    companies: number;
  };
}

export interface ActivitySeriesPoint {
  date: string;
  companies: number;
  candidates: number;
  vacancies: number;
  applications: number;
}

export interface ActivitySeriesSummary {
  points: ActivitySeriesPoint[];
  totals: {
    companies: { current: number; previous: number; deltaPercent: number | null };
    candidates: { current: number; previous: number; deltaPercent: number | null };
    vacancies: { current: number; previous: number; deltaPercent: number | null };
    applications: { current: number; previous: number; deltaPercent: number | null };
  };
}

export interface AttentionPreviewItem {
  id: string;
  title: string;
  subtitle: string;
  createdAt: string | null;
  href: string;
}

export interface AttentionQueueCategory {
  id: "verifications" | "reports" | "tickets" | "alerts";
  label: string;
  description: string;
  count: number;
  href: string;
  requiredPermission: AdminPermissionKey | null;
  recentItems: AttentionPreviewItem[];
}

export interface SupervisionAlertItem {
  id: string;
  severity: "critical" | "warning" | "info";
  source: "integration" | "security" | "support" | "compliance";
  title: string;
  description: string;
  timestamp: string | null;
  href: string | null;
}

export interface RecentActivityItem {
  id: string;
  type:
    | "company_registered"
    | "candidate_registered"
    | "vacancy_published"
    | "verification_requested"
    | "report_resolved"
    | "admin_action";
  typeLabel: string;
  description: string;
  entity: string;
  actor: string | null;
  timestamp: string;
  href: string | null;
}

export interface AdminOverviewData {
  generatedAt: string;
  window: {
    preset: ResolvedDateWindow["preset"];
    fromDate: string;
    toDate: string;
    daysCount: number;
    label: string;
  };
  access: {
    subRole: AdminSubRole | null;
    isSuperAdmin: boolean;
    permissions: AdminPermissionKey[];
  };
  kpis: SectionResult<KpiMetric[]>;
  activity: SectionResult<ActivitySeriesSummary>;
  attention: SectionResult<AttentionQueueCategory[]>;
  supervision: SectionResult<SupervisionAlertItem[]>;
  recentActivity: SectionResult<RecentActivityItem[]>;
}

const ALL_ADMIN_PERMISSIONS: AdminPermissionKey[] = [
  "manage_users",
  "manage_companies",
  "verify_documents",
  "manage_vacancies",
  "analytics_access",
  "system_settings",
];

function buildDateBuckets(from: Date, daysCount: number): string[] {
  const keys: string[] = [];
  const baseMs = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  for (let i = 0; i < daysCount; i += 1) {
    keys.push(new Date(baseMs + i * 86_400_000).toISOString().slice(0, 10));
  }
  return keys;
}

function countByDay(
  rows: Array<{ ts: string | null }>,
  buckets: Map<string, number>
): void {
  for (const row of rows) {
    if (!row.ts) continue;
    const key = row.ts.slice(0, 10);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
  }
}

async function safeSection<T>(
  fallback: T,
  loader: () => Promise<T>,
  errorMessage: string
): Promise<SectionResult<T>> {
  try {
    const data = await loader();
    return { data, error: null };
  } catch (err) {
    console.error(`[admin-overview] ${errorMessage}:`, err);
    return { data: fallback, error: errorMessage };
  }
}

async function loadKpisAndActivity(
  window: ResolvedDateWindow
): Promise<{ kpis: KpiMetric[]; activity: ActivitySeriesSummary }> {
  // Uses createAdminClient() strictly after requireAdminAuth() in getAdminOverviewData()
  // because applications and non-active vacancies lack an admin SELECT RLS policy.
  const adminDb = createAdminClient();
  const { fromIso, toIso, previousFromIso, previousToIso } = window;

  const [
    totalCompaniesRes,
    totalCandidatesRes,
    totalCompanyUsersRes,
    activeVacanciesRes,
    totalApplicationsRes,
    prevCompaniesRes,
    prevCandidatesRes,
    prevVacanciesRes,
    prevApplicationsRes,
    periodCompaniesRows,
    periodCandidatesRows,
    periodVacanciesRows,
    periodApplicationsRows,
  ] = await Promise.all([
    adminDb.from("company_profiles").select("id", { count: "exact", head: true }),
    adminDb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "candidate"),
    adminDb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "company"),
    adminDb
      .from("vacancies")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .eq("status", "Activa"),
    adminDb.from("applications").select("id", { count: "exact", head: true }),
    adminDb
      .from("company_profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", previousFromIso)
      .lte("created_at", previousToIso),
    adminDb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "candidate")
      .gte("created_at", previousFromIso)
      .lte("created_at", previousToIso),
    adminDb
      .from("vacancies")
      .select("id", { count: "exact", head: true })
      .gte("created_at", previousFromIso)
      .lte("created_at", previousToIso),
    adminDb
      .from("applications")
      .select("id", { count: "exact", head: true })
      .gte("applied_at", previousFromIso)
      .lte("applied_at", previousToIso),
    adminDb
      .from("company_profiles")
      .select("created_at")
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
    adminDb
      .from("profiles")
      .select("created_at")
      .eq("role", "candidate")
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
    adminDb
      .from("vacancies")
      .select("created_at")
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
    adminDb
      .from("applications")
      .select("applied_at")
      .gte("applied_at", fromIso)
      .lte("applied_at", toIso),
  ]);

  const periodCompanies = periodCompaniesRows.data ?? [];
  const periodCandidates = periodCandidatesRows.data ?? [];
  const periodVacancies = periodVacanciesRows.data ?? [];
  const periodApplications = periodApplicationsRows.data ?? [];

  const totalCompanies = totalCompaniesRes.count ?? 0;
  const totalCandidates = totalCandidatesRes.count ?? 0;
  const totalCompanyUsers = totalCompanyUsersRes.count ?? 0;
  const totalUsers = totalCandidates + totalCompanyUsers;
  const activeVacancies = activeVacanciesRes.count ?? 0;
  const totalApplications = totalApplicationsRes.count ?? 0;

  const prevCompaniesCount = prevCompaniesRes.count ?? 0;
  const prevCandidatesCount = prevCandidatesRes.count ?? 0;
  const prevUsersCount = prevCandidatesCount + prevCompaniesCount;
  const prevVacanciesCount = prevVacanciesRes.count ?? 0;
  const prevApplicationsCount = prevApplicationsRes.count ?? 0;

  const periodUsersCount = periodCandidates.length + periodCompanies.length;

  const kpis: KpiMetric[] = [
    {
      id: "companies",
      total: totalCompanies,
      periodCount: periodCompanies.length,
      previousPeriodCount: prevCompaniesCount,
      deltaPercent: calculateDeltaPercent(periodCompanies.length, prevCompaniesCount),
    },
    {
      id: "users",
      total: totalUsers,
      periodCount: periodUsersCount,
      previousPeriodCount: prevUsersCount,
      deltaPercent: calculateDeltaPercent(periodUsersCount, prevUsersCount),
      breakdown: {
        candidates: totalCandidates,
        companies: totalCompanyUsers,
      },
    },
    {
      id: "vacancies",
      total: activeVacancies,
      periodCount: periodVacancies.length,
      previousPeriodCount: prevVacanciesCount,
      deltaPercent: calculateDeltaPercent(periodVacancies.length, prevVacanciesCount),
    },
    {
      id: "applications",
      total: totalApplications,
      periodCount: periodApplications.length,
      previousPeriodCount: prevApplicationsCount,
      deltaPercent: calculateDeltaPercent(
        periodApplications.length,
        prevApplicationsCount
      ),
    },
  ];

  const dateKeys = buildDateBuckets(window.from, window.daysCount);
  const companyBuckets = new Map(dateKeys.map((k) => [k, 0]));
  const candidateBuckets = new Map(dateKeys.map((k) => [k, 0]));
  const vacancyBuckets = new Map(dateKeys.map((k) => [k, 0]));
  const applicationBuckets = new Map(dateKeys.map((k) => [k, 0]));

  countByDay(
    periodCompanies.map((r) => ({ ts: r.created_at })),
    companyBuckets
  );
  countByDay(
    periodCandidates.map((r) => ({ ts: r.created_at })),
    candidateBuckets
  );
  countByDay(
    periodVacancies.map((r) => ({ ts: r.created_at })),
    vacancyBuckets
  );
  countByDay(
    periodApplications.map((r) => ({ ts: r.applied_at })),
    applicationBuckets
  );

  const points: ActivitySeriesPoint[] = dateKeys.map((date) => ({
    date,
    companies: companyBuckets.get(date) ?? 0,
    candidates: candidateBuckets.get(date) ?? 0,
    vacancies: vacancyBuckets.get(date) ?? 0,
    applications: applicationBuckets.get(date) ?? 0,
  }));

  const activity: ActivitySeriesSummary = {
    points,
    totals: {
      companies: {
        current: periodCompanies.length,
        previous: prevCompaniesCount,
        deltaPercent: calculateDeltaPercent(periodCompanies.length, prevCompaniesCount),
      },
      candidates: {
        current: periodCandidates.length,
        previous: prevCandidatesCount,
        deltaPercent: calculateDeltaPercent(periodCandidates.length, prevCandidatesCount),
      },
      vacancies: {
        current: periodVacancies.length,
        previous: prevVacanciesCount,
        deltaPercent: calculateDeltaPercent(periodVacancies.length, prevVacanciesCount),
      },
      applications: {
        current: periodApplications.length,
        previous: prevApplicationsCount,
        deltaPercent: calculateDeltaPercent(
          periodApplications.length,
          prevApplicationsCount
        ),
      },
    },
  };

  return { kpis, activity };
}

async function loadAttentionQueue(
  supabase: Awaited<ReturnType<typeof requireAdminAuth>>["supabase"],
  permissions: Set<AdminPermissionKey>,
  isSuperAdmin: boolean
): Promise<AttentionQueueCategory[]> {
  const adminDb = createAdminClient();
  const canVerify = isSuperAdmin || permissions.has("verify_documents");
  const canModerate = isSuperAdmin || permissions.has("manage_vacancies");
  const canSupport = isSuperAdmin || permissions.has("manage_users");

  const [
    pendingCompanyVerifCount,
    pendingDocsCount,
    recentPendingCompanies,
    recentPendingDocs,
    pendingReportsCount,
    recentPendingReports,
    openTicketsCount,
    recentOpenTickets,
    pendingArcoCount,
    stampingErrorsCount,
  ] = await Promise.all([
    canVerify
      ? supabase
          .from("company_profiles")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "pending")
      : Promise.resolve({ count: 0 }),
    canVerify
      ? supabase
          .from("profile_documents")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    canVerify
      ? supabase
          .from("company_profiles")
          .select("id, company_name, created_at")
          .eq("verification_status", "pending")
          .order("created_at", { ascending: false })
          .limit(2)
      : Promise.resolve({ data: [] }),
    canVerify
      ? supabase
          .from("profile_documents")
          .select("id, doc_type, created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(2)
      : Promise.resolve({ data: [] }),
    canModerate
      ? supabase
          .from("vacancy_reports")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    canModerate
      ? supabase
          .from("vacancy_reports")
          .select("id, reason, created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] }),
    canSupport
      ? supabase
          .from("support_tickets")
          .select("id", { count: "exact", head: true })
          .in("status", ["abierto", "en_progreso"])
      : Promise.resolve({ count: 0 }),
    canSupport
      ? supabase
          .from("support_tickets")
          .select("id, ticket_number, subject, priority, created_at")
          .in("status", ["abierto", "en_progreso"])
          .order("created_at", { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] }),
    supabase
      .from("arco_requests")
      .select("id", { count: "exact", head: true })
      .neq("status", "completed"),
    adminDb
      .from("payroll_stamping_jobs")
      .select("id", { count: "exact", head: true })
      .or("status.eq.failed,status.eq.completed_with_errors,failed_count.gt.0"),
  ]);

  const verificationPreview: AttentionPreviewItem[] = [
    ...(recentPendingCompanies.data ?? []).map((c) => ({
      id: `comp-${c.id}`,
      title: c.company_name || "Empresa sin razón social",
      subtitle: "Verificación empresarial",
      createdAt: c.created_at,
      href: `/dashboard/admin/verifications/${c.id}`,
    })),
    ...(recentPendingDocs.data ?? []).map((d) => ({
      id: `doc-${d.id}`,
      title: `Documento ${String(d.doc_type ?? "").toUpperCase() || "oficial"}`,
      subtitle: "Revisión de expediente",
      createdAt: d.created_at,
      href: "/dashboard/admin/verifications",
    })),
  ].slice(0, 3);

  const reportPreview: AttentionPreviewItem[] = (recentPendingReports.data ?? []).map(
    (r) => ({
      id: r.id,
      title: r.reason || "Reporte de vacante",
      subtitle: "Pendiente de moderación",
      createdAt: r.created_at,
      href: "/dashboard/admin/reports",
    })
  );

  const ticketPreview: AttentionPreviewItem[] = (recentOpenTickets.data ?? []).map(
    (t) => ({
      id: t.id,
      title: t.subject || `Ticket ${t.ticket_number || ""}`.trim(),
      subtitle: `Prioridad ${t.priority || "media"}`,
      createdAt: t.created_at,
      href: `/dashboard/admin/support/tickets/${t.id}`,
    })
  );

  const categories: AttentionQueueCategory[] = [];

  if (canVerify) {
    categories.push({
      id: "verifications",
      label: "Verificaciones pendientes",
      description: "Empresas y documentos por dictaminar",
      count: (pendingCompanyVerifCount.count ?? 0) + (pendingDocsCount.count ?? 0),
      href: "/dashboard/admin/verifications",
      requiredPermission: "verify_documents",
      recentItems: verificationPreview,
    });
  }

  if (canModerate) {
    categories.push({
      id: "reports",
      label: "Reportes abiertos",
      description: "Alertas de vacantes o cuentas sin resolver",
      count: pendingReportsCount.count ?? 0,
      href: "/dashboard/admin/reports",
      requiredPermission: "manage_vacancies",
      recentItems: reportPreview,
    });
  }

  if (canSupport) {
    categories.push({
      id: "tickets",
      label: "Tickets de soporte",
      description: "Solicitudes abiertas o en progreso",
      count: openTicketsCount.count ?? 0,
      href: "/dashboard/admin/support",
      requiredPermission: "manage_users",
      recentItems: ticketPreview,
    });
  }

  categories.push({
    id: "alerts",
    label: "Alertas administrativas",
    description: "Solicitudes ARCO pendientes y fallos de timbrado",
    count: (pendingArcoCount.count ?? 0) + (stampingErrorsCount.count ?? 0),
    href: "/dashboard/admin/settings",
    requiredPermission: null,
    recentItems: [],
  });

  return categories;
}

async function loadSupervisionAlerts(
  supabase: Awaited<ReturnType<typeof requireAdminAuth>>["supabase"],
  isSuperAdmin: boolean
): Promise<SupervisionAlertItem[]> {
  const adminDb = createAdminClient();

  const [stampingJobsRes, urgentTicketsRes, pendingArcoRes, staffAuditRes] =
    await Promise.all([
      adminDb
        .from("payroll_stamping_jobs")
        .select("id, status, failed_count, last_error, updated_at, created_at")
        .or("status.eq.failed,status.eq.completed_with_errors,failed_count.gt.0")
        .order("updated_at", { ascending: false })
        .limit(3),
      supabase
        .from("support_tickets")
        .select("id, ticket_number, subject, priority, created_at")
        .in("status", ["abierto", "en_progreso"])
        .in("priority", ["urgente", "alta"])
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("arco_requests")
        .select("id, request_type, status, created_at")
        .neq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(3),
      isSuperAdmin
        ? supabase
            .from("admin_staff_audit_log")
            .select("id, operation, created_at")
            .order("created_at", { ascending: false })
            .limit(3)
        : Promise.resolve({ data: [] }),
    ]);

  const alerts: SupervisionAlertItem[] = [];

  for (const job of stampingJobsRes.data ?? []) {
    const failedCount = job.failed_count ?? 0;
    alerts.push({
      id: `stamping-${job.id}`,
      severity: job.status === "failed" ? "critical" : "warning",
      source: "integration",
      title:
        job.status === "failed"
          ? "Fallo en lote de timbrado CFDI"
          : `Lote de timbrado con ${failedCount} error${failedCount === 1 ? "" : "es"}`,
      description:
        job.last_error?.slice(0, 140) ||
        "Un proceso de timbrado reportó incidencias con el proveedor PAC.",
      timestamp: job.updated_at || job.created_at,
      href: null,
    });
  }

  for (const ticket of urgentTicketsRes.data ?? []) {
    alerts.push({
      id: `ticket-${ticket.id}`,
      severity: ticket.priority === "urgente" ? "critical" : "warning",
      source: "support",
      title: `Ticket ${ticket.priority}: ${ticket.subject || ticket.ticket_number || "Sin asunto"}`,
      description: "Solicitud de soporte prioritaria abierta.",
      timestamp: ticket.created_at,
      href: `/dashboard/admin/support/tickets/${ticket.id}`,
    });
  }

  for (const arco of pendingArcoRes.data ?? []) {
    alerts.push({
      id: `arco-${arco.id}`,
      severity: "warning",
      source: "compliance",
      title: `Solicitud ARCO pendiente (${arco.request_type || "privacidad"})`,
      description: "Requiere seguimiento dentro del plazo legal de cumplimiento.",
      timestamp: arco.created_at,
      href: "/dashboard/admin/settings",
    });
  }

  for (const audit of staffAuditRes.data ?? []) {
    alerts.push({
      id: `audit-${audit.id}`,
      severity: "info",
      source: "security",
      title: `Evento administrativo: ${audit.operation}`,
      description: "Cambio registrado en la auditoría de personal administrativo.",
      timestamp: audit.created_at,
      href: "/dashboard/admin/staff",
    });
  }

  return alerts.sort((a, b) => {
    const tA = a.timestamp ? Date.parse(a.timestamp) : 0;
    const tB = b.timestamp ? Date.parse(b.timestamp) : 0;
    return tB - tA;
  });
}

async function loadRecentActivity(
  supabase: Awaited<ReturnType<typeof requireAdminAuth>>["supabase"],
  isSuperAdmin: boolean
): Promise<RecentActivityItem[]> {
  const adminDb = createAdminClient();

  const [
    companiesRes,
    candidatesRes,
    vacanciesRes,
    verificationsRes,
    resolvedReportsRes,
    auditLogRes,
  ] = await Promise.all([
    supabase
      .from("company_profiles")
      .select("id, company_name, created_at")
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("profiles")
      .select("id, full_name, created_at")
      .eq("role", "candidate")
      .order("created_at", { ascending: false })
      .limit(4),
    adminDb
      .from("vacancies")
      .select("id, title, category, created_at")
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("company_profiles")
      .select("id, company_name, updated_at, created_at")
      .eq("verification_status", "pending")
      .order("updated_at", { ascending: false })
      .limit(3),
    supabase
      .from("vacancy_reports")
      .select("id, reason, action_taken, updated_at")
      .neq("status", "pending")
      .order("updated_at", { ascending: false })
      .limit(3),
    isSuperAdmin
      ? supabase
          .from("admin_staff_audit_log")
          .select("id, operation, actor_profile_id, created_at")
          .order("created_at", { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] }),
  ]);

  const actorIds = Array.from(
    new Set(
      (auditLogRes.data ?? [])
        .map((a) => a.actor_profile_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const actorNames = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", actorIds);
    for (const actor of actors ?? []) {
      if (actor.full_name) actorNames.set(actor.id, actor.full_name);
    }
  }

  const events: RecentActivityItem[] = [];

  for (const c of companiesRes.data ?? []) {
    if (!c.created_at) continue;
    events.push({
      id: `comp-${c.id}`,
      type: "company_registered",
      typeLabel: "Nueva empresa",
      description: "Registro de empresa completado en la plataforma",
      entity: c.company_name || "Empresa registrada",
      actor: null,
      timestamp: c.created_at,
      href: `/dashboard/admin/companies/${c.id}`,
    });
  }

  for (const p of candidatesRes.data ?? []) {
    if (!p.created_at) continue;
    events.push({
      id: `cand-${p.id}`,
      type: "candidate_registered",
      typeLabel: "Nuevo candidato",
      description: "Alta de perfil de candidato",
      entity: p.full_name || "Candidato registrado",
      actor: null,
      timestamp: p.created_at,
      href: "/dashboard/admin/users",
    });
  }

  for (const v of vacanciesRes.data ?? []) {
    if (!v.created_at) continue;
    events.push({
      id: `vac-${v.id}`,
      type: "vacancy_published",
      typeLabel: "Vacante publicada",
      description: v.category ? `Categoría ${v.category}` : "Nueva vacante publicada",
      entity: v.title || "Vacante sin título",
      actor: null,
      timestamp: v.created_at,
      href: null,
    });
  }

  for (const v of verificationsRes.data ?? []) {
    const ts = v.updated_at || v.created_at;
    if (!ts) continue;
    events.push({
      id: `verif-${v.id}`,
      type: "verification_requested",
      typeLabel: "Verificación",
      description: "Solicitud de verificación pendiente de revisión",
      entity: v.company_name || "Empresa por verificar",
      actor: null,
      timestamp: ts,
      href: `/dashboard/admin/verifications/${v.id}`,
    });
  }

  for (const r of resolvedReportsRes.data ?? []) {
    if (!r.updated_at) continue;
    events.push({
      id: `rep-${r.id}`,
      type: "report_resolved",
      typeLabel: "Reporte resuelto",
      description: r.action_taken || "Dictamen de moderación aplicado",
      entity: r.reason || "Reporte de vacante",
      actor: null,
      timestamp: r.updated_at,
      href: "/dashboard/admin/reports",
    });
  }

  for (const a of auditLogRes.data ?? []) {
    if (!a.created_at) continue;
    events.push({
      id: `adm-${a.id}`,
      type: "admin_action",
      typeLabel: "Acción administrativa",
      description: `Operación registrada: ${a.operation}`,
      entity: "Personal administrativo",
      actor: a.actor_profile_id
        ? actorNames.get(a.actor_profile_id) ?? "Administrador"
        : "Sistema",
      timestamp: a.created_at,
      href: "/dashboard/admin/staff",
    });
  }

  return events
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, 12);
}

export async function getAdminOverviewData(
  window: ResolvedDateWindow
): Promise<AdminOverviewData> {
  const { supabase, staff } = await requireAdminAuth();

  const subRole = staff?.sub_role ?? null;
  const isSuperAdmin = subRole === "super_admin";
  const effectivePermissions: AdminPermissionKey[] = isSuperAdmin
    ? ALL_ADMIN_PERMISSIONS
    : staff?.permissions ?? [];
  const permissionSet = new Set<AdminPermissionKey>(effectivePermissions);

  const emptyActivity: ActivitySeriesSummary = {
    points: [],
    totals: {
      companies: { current: 0, previous: 0, deltaPercent: 0 },
      candidates: { current: 0, previous: 0, deltaPercent: 0 },
      vacancies: { current: 0, previous: 0, deltaPercent: 0 },
      applications: { current: 0, previous: 0, deltaPercent: 0 },
    },
  };

  const [metricsResult, attentionResult, supervisionResult, recentActivityResult] =
    await Promise.all([
      safeSection(
        { kpis: [] as KpiMetric[], activity: emptyActivity },
        () => loadKpisAndActivity(window),
        "No se pudieron cargar los indicadores y series de actividad."
      ),
      safeSection(
        [] as AttentionQueueCategory[],
        () => loadAttentionQueue(supabase, permissionSet, isSuperAdmin),
        "No se pudo cargar la bandeja de pendientes de atención."
      ),
      safeSection(
        [] as SupervisionAlertItem[],
        () => loadSupervisionAlerts(supabase, isSuperAdmin),
        "No se pudieron cargar las alertas de supervisión."
      ),
      safeSection(
        [] as RecentActivityItem[],
        () => loadRecentActivity(supabase, isSuperAdmin),
        "No se pudo cargar el registro de actividad reciente."
      ),
    ]);

  return {
    generatedAt: new Date().toISOString(),
    window: {
      preset: window.preset,
      fromDate: window.from.toISOString().slice(0, 10),
      toDate: window.to.toISOString().slice(0, 10),
      daysCount: window.daysCount,
      label: window.label,
    },
    access: {
      subRole,
      isSuperAdmin,
      permissions: effectivePermissions,
    },
    kpis: {
      data: metricsResult.data.kpis,
      error: metricsResult.error,
    },
    activity: {
      data: metricsResult.data.activity,
      error: metricsResult.error,
    },
    attention: attentionResult,
    supervision: supervisionResult,
    recentActivity: recentActivityResult,
  };
}
