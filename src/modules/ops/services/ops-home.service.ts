import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { countPendingModerationCases } from "./ops-moderation.service";
import { countOpenCriticalErrors } from "./ops-errors.service";

export interface OpsAttentionSummary {
  pendingCompanies: number;
  pendingReports: number;
  criticalErrors: number;
}

export interface OpsKpiDelta {
  percent: number | null;
  direction: "up" | "down" | "flat";
}

export interface OpsKpiMetric {
  id: "companies" | "users" | "vacancies" | "applications";
  total: number;
  currentPeriod: number;
  previousPeriod: number;
  delta: OpsKpiDelta;
}

export interface OpsActivityEntry {
  id: string;
  operation: string;
  actorName: string | null;
  createdAt: string;
}

export function computePeriodDelta(
  current: number,
  previous: number
): OpsKpiDelta {
  if (current === 0 && previous === 0) {
    return { percent: 0, direction: "flat" };
  }
  if (previous === 0) {
    return { percent: 100, direction: "up" };
  }
  const diff = current - previous;
  const percent = Math.round((diff / previous) * 100);
  if (percent > 0) return { percent, direction: "up" };
  if (percent < 0) return { percent, direction: "down" };
  return { percent: 0, direction: "flat" };
}

export async function getOpsAttentionCounts(
  adminClient: SupabaseClient<Database>
): Promise<OpsAttentionSummary> {
  const [pendingCompaniesRes, pendingReports, criticalErrors] =
    await Promise.all([
      adminClient
        .from("company_profiles")
        .select("id", { count: "exact", head: true })
        .or("verification_status.is.null,verification_status.eq.pending")
        .neq("subscription_status", "suspended"),
      countPendingModerationCases(adminClient).catch(() => 0),
      countOpenCriticalErrors(adminClient).catch(() => 0),
    ]);

  return {
    pendingCompanies: pendingCompaniesRes.count ?? 0,
    pendingReports,
    criticalErrors,
  };
}

export async function getOpsKpiSummary(
  adminClient: SupabaseClient<Database>
): Promise<OpsKpiMetric[]> {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = new Date(now - 30 * dayMs).toISOString();
  const sixtyDaysAgo = new Date(now - 60 * dayMs).toISOString();

  const [
    companiesTotal,
    companiesCurr,
    companiesPrev,
    usersTotal,
    usersCurr,
    usersPrev,
    vacanciesTotal,
    vacanciesCurr,
    vacanciesPrev,
    appsTotal,
    appsCurr,
    appsPrev,
  ] = await Promise.all([
    adminClient
      .from("company_profiles")
      .select("id", { count: "exact", head: true }),
    adminClient
      .from("company_profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", thirtyDaysAgo),
    adminClient
      .from("company_profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sixtyDaysAgo)
      .lt("created_at", thirtyDaysAgo),

    adminClient.from("profiles").select("id", { count: "exact", head: true }),
    adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", thirtyDaysAgo),
    adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sixtyDaysAgo)
      .lt("created_at", thirtyDaysAgo),

    adminClient
      .from("vacancies")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    adminClient
      .from("vacancies")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .gte("created_at", thirtyDaysAgo),
    adminClient
      .from("vacancies")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .gte("created_at", sixtyDaysAgo)
      .lt("created_at", thirtyDaysAgo),

    adminClient
      .from("applications")
      .select("id", { count: "exact", head: true }),
    adminClient
      .from("applications")
      .select("id", { count: "exact", head: true })
      .gte("created_at", thirtyDaysAgo),
    adminClient
      .from("applications")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sixtyDaysAgo)
      .lt("created_at", thirtyDaysAgo),
  ]);

  const makeMetric = (
    id: OpsKpiMetric["id"],
    total: number | null,
    curr: number | null,
    prev: number | null
  ): OpsKpiMetric => {
    const currentPeriod = curr ?? 0;
    const previousPeriod = prev ?? 0;
    return {
      id,
      total: total ?? 0,
      currentPeriod,
      previousPeriod,
      delta: computePeriodDelta(currentPeriod, previousPeriod),
    };
  };

  return [
    makeMetric(
      "companies",
      companiesTotal.count,
      companiesCurr.count,
      companiesPrev.count
    ),
    makeMetric("users", usersTotal.count, usersCurr.count, usersPrev.count),
    makeMetric(
      "vacancies",
      vacanciesTotal.count,
      vacanciesCurr.count,
      vacanciesPrev.count
    ),
    makeMetric("applications", appsTotal.count, appsCurr.count, appsPrev.count),
  ];
}

export async function getOpsRecentActivity(
  adminClient: SupabaseClient<Database>,
  limit = 5
): Promise<OpsActivityEntry[]> {
  const { data: logs, error } = await adminClient
    .from("admin_staff_audit_log")
    .select("id, operation, actor_profile_id, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !logs || logs.length === 0) {
    return [];
  }

  const actorIds = Array.from(
    new Set(
      logs
        .map((row) => row.actor_profile_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const actorNames = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await adminClient
      .from("profiles")
      .select("id, full_name, email")
      .in("id", actorIds);

    for (const actor of actors ?? []) {
      actorNames.set(
        actor.id,
        actor.full_name?.trim() || actor.email.split("@")[0] || "Admin"
      );
    }
  }

  return logs.map((row) => ({
    id: row.id,
    operation: row.operation,
    actorName: row.actor_profile_id
      ? (actorNames.get(row.actor_profile_id) ?? null)
      : null,
    createdAt: row.created_at,
  }));
}
