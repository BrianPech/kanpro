import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import type {
  ModerationAction,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from "../schemas/moderation.schema";
import { blockOpsUser } from "./ops-users.service";

export interface RawReportRow {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  reporter_id: string;
  reason: ReportReason;
  comment: string | null;
  status: ReportStatus;
  resolution: string | null;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface ModerationCaseListItem {
  targetType: ReportTargetType;
  targetId: string;
  targetName: string;
  primaryReason: ReportReason;
  severity: number;
  reportCount: number;
  status: ReportStatus;
  oldestReportAt: string;
  latestReportAt: string;
  resolution: string | null;
}

export interface ModerationReportEntry {
  id: string;
  reason: ReportReason;
  comment: string | null;
  status: ReportStatus;
  resolution: string | null;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface ModerationTargetPreview {
  targetType: ReportTargetType;
  targetId: string;
  title: string;
  subtitle: string | null;
  body: string | null;
  statusLabel: string | null;
  ownerUserId: string | null;
  exists: boolean;
}

export interface ModerationCaseDetail {
  target: ModerationTargetPreview;
  activeReports: ModerationReportEntry[];
  historyReports: ModerationReportEntry[];
  status: ReportStatus;
}

const REASON_SEVERITY: Record<ReportReason, number> = {
  illegal: 4,
  fraud: 3,
  harassment: 3,
  spam: 2,
  inaccurate: 1,
  other: 1,
};

export function getReasonSeverity(reason: ReportReason): number {
  return REASON_SEVERITY[reason] ?? 1;
}

export function groupAndSortModerationCases(
  reports: readonly RawReportRow[],
  targetNames: ReadonlyMap<string, string>
): ModerationCaseListItem[] {
  const groups = new Map<string, RawReportRow[]>();

  for (const report of reports) {
    const key = `${report.target_type}:${report.target_id}`;
    const list = groups.get(key);
    if (list) {
      list.push(report);
    } else {
      groups.set(key, [report]);
    }
  }

  const cases: ModerationCaseListItem[] = [];

  for (const [key, list] of groups.entries()) {
    const first = list[0];
    let primaryReason: ReportReason = first.reason;
    let maxSeverity = getReasonSeverity(first.reason);
    let oldest = first.created_at;
    let latest = first.created_at;

    for (const item of list) {
      const sev = getReasonSeverity(item.reason);
      if (sev > maxSeverity) {
        maxSeverity = sev;
        primaryReason = item.reason;
      }
      if (item.created_at < oldest) oldest = item.created_at;
      if (item.created_at > latest) latest = item.created_at;
    }

    cases.push({
      targetType: first.target_type,
      targetId: first.target_id,
      targetName: targetNames.get(key) ?? "Contenido reportado",
      primaryReason,
      severity: maxSeverity,
      reportCount: list.length,
      status: first.status,
      oldestReportAt: oldest,
      latestReportAt: latest,
      resolution: first.resolution,
    });
  }

  return cases.sort((a, b) => {
    if (b.severity !== a.severity) return b.severity - a.severity;
    const timeA = new Date(a.oldestReportAt).getTime() || 0;
    const timeB = new Date(b.oldestReportAt).getTime() || 0;
    return timeA - timeB;
  });
}

// Helper to query public.reports cleanly before supabase.ts types are regenerated
function reportsTable(supabase: SupabaseClient<Database>) {
  return (supabase as unknown as SupabaseClient).from("reports");
}

export async function countPendingModerationCases(
  adminClient: SupabaseClient<Database>
): Promise<number> {
  const { data, error } = await reportsTable(adminClient)
    .select("target_type, target_id")
    .eq("status", "pending");

  if (error || !data) return 0;

  const uniqueTargets = new Set<string>();
  for (const row of data as Array<{ target_type: string; target_id: string }>) {
    uniqueTargets.add(`${row.target_type}:${row.target_id}`);
  }
  return uniqueTargets.size;
}

async function resolveTargetNames(
  adminClient: SupabaseClient<Database>,
  reports: readonly RawReportRow[]
): Promise<Map<string, string>> {
  const companyIds = new Set<string>();
  const vacancyIds = new Set<string>();
  const profileIds = new Set<string>();

  for (const r of reports) {
    if (r.target_type === "company") companyIds.add(r.target_id);
    if (r.target_type === "vacancy") vacancyIds.add(r.target_id);
    if (r.target_type === "profile") profileIds.add(r.target_id);
  }

  const [companiesRes, vacanciesRes, profilesRes] = await Promise.all([
    companyIds.size > 0
      ? adminClient
          .from("company_profiles")
          .select("id, company_name")
          .in("id", Array.from(companyIds))
      : Promise.resolve({ data: [] }),
    vacancyIds.size > 0
      ? adminClient
          .from("vacancies")
          .select("id, title")
          .in("id", Array.from(vacancyIds))
      : Promise.resolve({ data: [] }),
    profileIds.size > 0
      ? adminClient
          .from("profiles")
          .select("id, full_name, email")
          .in("id", Array.from(profileIds))
      : Promise.resolve({ data: [] }),
  ]);

  const map = new Map<string, string>();
  for (const c of companiesRes.data ?? []) {
    map.set(`company:${c.id}`, c.company_name?.trim() || "Empresa");
  }
  for (const v of vacanciesRes.data ?? []) {
    map.set(`vacancy:${v.id}`, v.title?.trim() || "Vacante");
  }
  for (const p of profilesRes.data ?? []) {
    map.set(
      `profile:${p.id}`,
      p.full_name?.trim() || p.email?.split("@")[0] || "Perfil"
    );
  }

  return map;
}

export async function listOpsModerationCases(
  adminClient: SupabaseClient<Database>
): Promise<{
  casesByStatus: Record<ReportStatus, ModerationCaseListItem[]>;
  hasError: boolean;
}> {
  const { data, error } = await reportsTable(adminClient)
    .select("*")
    .order("created_at", { ascending: true })
    .limit(500);

  if (error || !data) {
    return {
      casesByStatus: { pending: [], in_review: [], resolved: [] },
      hasError: true,
    };
  }

  const rows = data as RawReportRow[];
  const names = await resolveTargetNames(adminClient, rows);

  const pendingRows = rows.filter((r) => r.status === "pending");
  const inReviewRows = rows.filter((r) => r.status === "in_review");
  const resolvedRows = rows.filter((r) => r.status === "resolved");

  return {
    casesByStatus: {
      pending: groupAndSortModerationCases(pendingRows, names),
      in_review: groupAndSortModerationCases(inReviewRows, names),
      resolved: groupAndSortModerationCases(resolvedRows, names).reverse(),
    },
    hasError: false,
  };
}

async function fetchTargetPreview(
  adminClient: SupabaseClient<Database>,
  targetType: ReportTargetType,
  targetId: string
): Promise<ModerationTargetPreview> {
  if (targetType === "vacancy") {
    const { data: vac } = await adminClient
      .from("vacancies")
      .select("id, title, description, location, status, is_active, company_id, recruiter_id")
      .eq("id", targetId)
      .maybeSingle();

    if (!vac) {
      return {
        targetType,
        targetId,
        title: "Vacante no encontrada",
        subtitle: null,
        body: null,
        statusLabel: null,
        ownerUserId: null,
        exists: false,
      };
    }

    let companyName: string | null = null;
    let ownerUserId: string | null = vac.recruiter_id ?? null;
    if (vac.company_id) {
      const { data: comp } = await adminClient
        .from("company_profiles")
        .select("company_name, owner_id")
        .eq("id", vac.company_id)
        .maybeSingle();
      companyName = comp?.company_name ?? null;
      if (comp?.owner_id) ownerUserId = comp.owner_id;
    }

    return {
      targetType,
      targetId,
      title: vac.title,
      subtitle: [companyName, vac.location].filter(Boolean).join(" · ") || null,
      body: vac.description || null,
      statusLabel: vac.is_active ? vac.status || "Activa" : "Oculta / Pausada",
      ownerUserId,
      exists: true,
    };
  }

  if (targetType === "company") {
    const { data: comp } = await adminClient
      .from("company_profiles")
      .select(
        "id, owner_id, company_name, industry, fiscal_address, description, verification_status, subscription_status"
      )
      .eq("id", targetId)
      .maybeSingle();

    if (!comp) {
      return {
        targetType,
        targetId,
        title: "Empresa no encontrada",
        subtitle: null,
        body: null,
        statusLabel: null,
        ownerUserId: null,
        exists: false,
      };
    }

    return {
      targetType,
      targetId,
      title: comp.company_name,
      subtitle: [comp.industry, comp.fiscal_address].filter(Boolean).join(" · ") || null,
      body: comp.description || null,
      statusLabel:
        comp.subscription_status === "suspended"
          ? "Suspendida"
          : comp.verification_status === "approved"
          ? "Verificada"
          : "Pendiente",
      ownerUserId: comp.owner_id ?? null,
      exists: true,
    };
  }

  const { data: prof } = await adminClient
    .from("profiles")
    .select("id, full_name, email, role, status")
    .eq("id", targetId)
    .maybeSingle();

  if (!prof) {
    return {
      targetType,
      targetId,
      title: "Perfil no encontrado",
      subtitle: null,
      body: null,
      statusLabel: null,
      ownerUserId: null,
      exists: false,
    };
  }

  return {
    targetType,
    targetId,
    title: prof.full_name?.trim() || prof.email,
    subtitle: `${prof.email} · ${prof.role}`,
    body: null,
    statusLabel: prof.status === "suspended" ? "Suspendido" : "Activo",
    ownerUserId: prof.id,
    exists: true,
  };
}

export async function getOpsModerationCaseDetail(
  adminClient: SupabaseClient<Database>,
  targetType: ReportTargetType,
  targetId: string
): Promise<ModerationCaseDetail | null> {
  const [target, reportsRes] = await Promise.all([
    fetchTargetPreview(adminClient, targetType, targetId),
    reportsTable(adminClient)
      .select("*")
      .eq("target_type", targetType)
      .eq("target_id", targetId)
      .order("created_at", { ascending: false }),
  ]);

  const rows = (reportsRes.data ?? []) as RawReportRow[];
  if (rows.length === 0) {
    return null;
  }

  const toEntry = (r: RawReportRow): ModerationReportEntry => ({
    id: r.id,
    reason: r.reason,
    comment: r.comment,
    status: r.status,
    resolution: r.resolution,
    resolutionNote: r.resolution_note,
    createdAt: r.created_at,
    resolvedAt: r.resolved_at,
  });

  const activeReports = rows
    .filter((r) => r.status !== "resolved")
    .map(toEntry);
  const historyReports = rows
    .filter((r) => r.status === "resolved")
    .map(toEntry);

  const status: ReportStatus = activeReports.some((r) => r.status === "pending")
    ? "pending"
    : activeReports.length > 0
    ? "in_review"
    : "resolved";

  return {
    target,
    activeReports,
    historyReports,
    status,
  };
}

export async function resolveModerationCase(
  adminClient: SupabaseClient<Database>,
  actorId: string,
  params: {
    targetType: ReportTargetType;
    targetId: string;
    action: ModerationAction;
    note: string;
  }
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { targetType, targetId, action, note } = params;
  const trimmedNote = note.trim();
  const now = new Date().toISOString();

  // Apply reversible content/account action on the server
  if (action === "hide") {
    if (targetType === "vacancy") {
      const { error } = await adminClient
        .from("vacancies")
        .update({ is_active: false, status: "Pausada", updated_at: now })
        .eq("id", targetId);
      if (error) return { ok: false, detail: error.message };
    } else if (targetType === "company") {
      const { error } = await adminClient
        .from("company_profiles")
        .update({ subscription_status: "suspended", updated_at: now })
        .eq("id", targetId);
      if (error) return { ok: false, detail: error.message };
    } else {
      const { error } = await adminClient
        .from("profiles")
        .update({ status: "inactive", updated_at: now })
        .eq("id", targetId);
      if (error) return { ok: false, detail: error.message };
    }
  } else if (action === "warn") {
    const preview = await fetchTargetPreview(adminClient, targetType, targetId);
    if (preview.ownerUserId) {
      // Never reveal who reported the content
      await adminClient.from("notifications").insert({
        user_id: preview.ownerUserId,
        type: "moderation_warning",
        title: "Aviso de moderación",
        description: trimmedNote,
        is_read: false,
      });
    }
  } else if (action === "suspend") {
    if (targetType === "profile") {
      const blockRes = await blockOpsUser(
        adminClient,
        actorId,
        targetId,
        trimmedNote
      );
      if (!blockRes.ok) {
        return { ok: false, detail: blockRes.detail };
      }
    } else if (targetType === "company") {
      const { error } = await adminClient
        .from("company_profiles")
        .update({ subscription_status: "suspended", updated_at: now })
        .eq("id", targetId);
      if (error) return { ok: false, detail: error.message };
    } else if (targetType === "vacancy") {
      const { data: vac } = await adminClient
        .from("vacancies")
        .select("company_id")
        .eq("id", targetId)
        .maybeSingle();

      await adminClient
        .from("vacancies")
        .update({ is_active: false, status: "Cerrada", updated_at: now })
        .eq("id", targetId);

      if (vac?.company_id) {
        await adminClient
          .from("company_profiles")
          .update({ subscription_status: "suspended", updated_at: now })
          .eq("id", vac.company_id);
      }
    }
  }

  const resolutionMap: Record<ModerationAction, string> = {
    dismiss: "dismissed",
    hide: "hidden",
    warn: "warned",
    suspend: "suspended",
  };

  const { error: updateReportsError } = await reportsTable(adminClient)
    .update({
      status: "resolved",
      resolution: resolutionMap[action],
      resolution_note: trimmedNote || null,
      resolved_by: actorId,
      resolved_at: now,
    })
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .in("status", ["pending", "in_review"]);

  if (updateReportsError) {
    return { ok: false, detail: updateReportsError.message };
  }

  const auditNextState: { [key: string]: Json } = {
    targetType,
    targetId,
    resolution: resolutionMap[action],
    note: trimmedNote || null,
  };

  await adminClient.from("admin_staff_audit_log").insert({
    actor_profile_id: actorId,
    target_profile_id:
      targetType === "profile" ? targetId : (null as unknown as string),
    operation: `ops_moderation.${action}`,
    previous_state: null,
    next_state: auditNextState,
  });

  return { ok: true };
}
