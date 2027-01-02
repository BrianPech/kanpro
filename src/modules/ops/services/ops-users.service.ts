import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import type { OpsUserFilter } from "../schemas/users.schema";

export const OPS_USERS_PAGE_SIZE = 20;

export type OpsUserRole = "candidate" | "company" | "admin";

export interface OpsUserListItem {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: OpsUserRole;
  isBlocked: boolean;
  createdAt: string;
}

export interface OpsUsersPageResult {
  items: OpsUserListItem[];
  total: number;
  page: number;
  hasMore: boolean;
  hasError: boolean;
}

export interface OpsUserCompanyMembership {
  companyId: string;
  companyName: string;
  role: string;
}

export interface OpsUserDetail {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: OpsUserRole;
  isBlocked: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  emailVerified: boolean;
  companies: OpsUserCompanyMembership[];
  canBlock: boolean;
  blockDisabledReason: "self" | "last_admin" | null;
}

export type BlockUserGuardResult =
  | { ok: true }
  | { ok: false; code: "cannot_block_self" | "cannot_block_last_admin" };

export function sanitizePostgrestSearch(raw: string): string {
  return raw.trim().replace(/[%_,()]/g, " ").replace(/\s+/g, " ").trim();
}

export function validateBlockUserGuards(params: {
  actorId: string;
  targetId: string;
  targetRole: string;
  activeAdminsCount: number;
}): BlockUserGuardResult {
  if (params.actorId === params.targetId) {
    return { ok: false, code: "cannot_block_self" };
  }
  if (params.targetRole === "admin" && params.activeAdminsCount <= 1) {
    return { ok: false, code: "cannot_block_last_admin" };
  }
  return { ok: true };
}

export async function listOpsUsers(
  supabase: SupabaseClient<Database>,
  params: { query: string; filter: OpsUserFilter; page: number }
): Promise<OpsUsersPageResult> {
  const from = (params.page - 1) * OPS_USERS_PAGE_SIZE;
  const to = from + OPS_USERS_PAGE_SIZE - 1;

  let query = supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, role, status, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.filter === "candidate") {
    query = query.eq("role", "candidate");
  } else if (params.filter === "company") {
    query = query.eq("role", "company");
  } else if (params.filter === "blocked") {
    query = query.eq("status", "suspended");
  }

  const safeSearch = sanitizePostgrestSearch(params.query);
  if (safeSearch.length > 0) {
    query = query.or(
      `full_name.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%`
    );
  }

  const { data, count, error } = await query;

  if (error || !data) {
    return {
      items: [],
      total: 0,
      page: params.page,
      hasMore: false,
      hasError: true,
    };
  }

  const total = count ?? data.length;
  const items: OpsUserListItem[] = data.map((row) => ({
    id: row.id,
    fullName: row.full_name?.trim() || row.email.split("@")[0] || "Sin nombre",
    email: row.email,
    avatarUrl: row.avatar_url ?? null,
    role: row.role,
    isBlocked: row.status === "suspended",
    createdAt: row.created_at,
  }));

  return {
    items,
    total,
    page: params.page,
    hasMore: from + items.length < total,
    hasError: false,
  };
}

export async function getOpsUserDetail(
  adminClient: SupabaseClient<Database>,
  userId: string,
  actorId: string
): Promise<OpsUserDetail | null> {
  const [profileRes, authRes, membershipsRes, ownedCompaniesRes, adminsCountRes] =
    await Promise.all([
      adminClient
        .from("profiles")
        .select("id, full_name, email, avatar_url, role, status, created_at")
        .eq("id", userId)
        .maybeSingle(),
      adminClient.auth.admin.getUserById(userId),
      adminClient
        .from("company_members")
        .select("company_id, role, company_profiles(company_name)")
        .eq("user_id", userId),
      adminClient
        .from("company_profiles")
        .select("id, company_name")
        .eq("owner_id", userId),
      adminClient
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin")
        .neq("status", "suspended"),
    ]);

  const profile = profileRes.data;
  if (profileRes.error || !profile) {
    return null;
  }

  const authUser = authRes.data?.user ?? null;

  const companyMap = new Map<string, OpsUserCompanyMembership>();
  for (const row of membershipsRes.data ?? []) {
    const joined = row.company_profiles as
      | { company_name?: string | null }
      | null;
    companyMap.set(row.company_id, {
      companyId: row.company_id,
      companyName: joined?.company_name?.trim() || "Empresa",
      role: row.role || "member",
    });
  }
  for (const owned of ownedCompaniesRes.data ?? []) {
    if (!companyMap.has(owned.id)) {
      companyMap.set(owned.id, {
        companyId: owned.id,
        companyName: owned.company_name?.trim() || "Empresa",
        role: "owner",
      });
    }
  }

  const guard = validateBlockUserGuards({
    actorId,
    targetId: profile.id,
    targetRole: profile.role,
    activeAdminsCount: adminsCountRes.count ?? 0,
  });

  const blockDisabledReason = guard.ok
    ? null
    : guard.code === "cannot_block_self"
    ? "self"
    : "last_admin";

  return {
    id: profile.id,
    fullName:
      profile.full_name?.trim() || profile.email.split("@")[0] || "Sin nombre",
    email: profile.email,
    avatarUrl: profile.avatar_url ?? null,
    role: profile.role,
    isBlocked: profile.status === "suspended",
    createdAt: profile.created_at,
    lastSignInAt: authUser?.last_sign_in_at ?? null,
    emailVerified: Boolean(authUser?.email_confirmed_at),
    companies: Array.from(companyMap.values()),
    canBlock: guard.ok,
    blockDisabledReason,
  };
}

async function writeOpsUserAuditLog(
  adminClient: SupabaseClient<Database>,
  params: {
    actorId: string;
    targetId: string;
    operation: string;
    previousState?: Json;
    nextState?: Json;
  }
): Promise<void> {
  await adminClient.from("admin_staff_audit_log").insert({
    actor_profile_id: params.actorId,
    target_profile_id: params.targetId,
    operation: params.operation,
    previous_state: params.previousState ?? null,
    next_state: params.nextState ?? null,
  });
}

export async function blockOpsUser(
  adminClient: SupabaseClient<Database>,
  actorId: string,
  targetId: string,
  reason: string
): Promise<
  | { ok: true }
  | {
      ok: false;
      code:
        | "cannot_block_self"
        | "cannot_block_last_admin"
        | "not_found"
        | "failed";
      detail: string;
    }
> {
  const [targetRes, adminsCountRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select("id, role, status")
      .eq("id", targetId)
      .maybeSingle(),
    adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .neq("status", "suspended"),
  ]);

  const target = targetRes.data;
  if (!target) {
    return { ok: false, code: "not_found", detail: "Usuario no encontrado." };
  }

  const guard = validateBlockUserGuards({
    actorId,
    targetId: target.id,
    targetRole: target.role,
    activeAdminsCount: adminsCountRes.count ?? 0,
  });

  if (!guard.ok) {
    return {
      ok: false,
      code: guard.code,
      detail:
        guard.code === "cannot_block_self"
          ? "No puedes bloquear tu propia cuenta."
          : "No puedes bloquear al último administrador activo.",
    };
  }

  const { error: profileError } = await adminClient
    .from("profiles")
    .update({ status: "suspended", updated_at: new Date().toISOString() })
    .eq("id", targetId);

  if (profileError) {
    return { ok: false, code: "failed", detail: profileError.message };
  }

  const { error: banError } = await adminClient.auth.admin.updateUserById(
    targetId,
    { ban_duration: "876000h" }
  );

  if (banError) {
    return { ok: false, code: "failed", detail: banError.message };
  }

  await (
    adminClient.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ error: { message: string } | null }>
  )("ops_revoke_user_sessions", { p_user_id: targetId });

  await writeOpsUserAuditLog(adminClient, {
    actorId,
    targetId,
    operation: "ops_user.block",
    previousState: { status: target.status, role: target.role },
    nextState: { status: "suspended", reason: reason.trim() },
  });

  return { ok: true };
}

export async function unblockOpsUser(
  adminClient: SupabaseClient<Database>,
  actorId: string,
  targetId: string
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { data: target } = await adminClient
    .from("profiles")
    .select("id, status, role")
    .eq("id", targetId)
    .maybeSingle();

  if (!target) {
    return { ok: false, detail: "Usuario no encontrado." };
  }

  const { error: profileError } = await adminClient
    .from("profiles")
    .update({ status: "active", updated_at: new Date().toISOString() })
    .eq("id", targetId);

  if (profileError) {
    return { ok: false, detail: profileError.message };
  }

  const { error: unbanError } = await adminClient.auth.admin.updateUserById(
    targetId,
    { ban_duration: "none" }
  );

  if (unbanError) {
    return { ok: false, detail: unbanError.message };
  }

  await writeOpsUserAuditLog(adminClient, {
    actorId,
    targetId,
    operation: "ops_user.unblock",
    previousState: { status: target.status, role: target.role },
    nextState: { status: "active" },
  });

  return { ok: true };
}

export async function revokeOpsUserSessions(
  adminClient: SupabaseClient<Database>,
  actorId: string,
  targetId: string
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { error } = await (
    adminClient.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ error: { message: string } | null }>
  )("ops_revoke_user_sessions", { p_user_id: targetId });

  if (error) {
    return { ok: false, detail: error.message };
  }

  await writeOpsUserAuditLog(adminClient, {
    actorId,
    targetId,
    operation: "ops_user.revoke_sessions",
  });

  return { ok: true };
}

export async function sendOpsUserPasswordReset(
  adminClient: SupabaseClient<Database>,
  actorId: string,
  targetId: string,
  redirectTo: string
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { data: target } = await adminClient
    .from("profiles")
    .select("email")
    .eq("id", targetId)
    .maybeSingle();

  if (!target?.email) {
    return { ok: false, detail: "Usuario sin correo registrado." };
  }

  const { error } = await adminClient.auth.resetPasswordForEmail(target.email, {
    redirectTo,
  });

  if (error) {
    return { ok: false, detail: error.message };
  }

  await writeOpsUserAuditLog(adminClient, {
    actorId,
    targetId,
    operation: "ops_user.send_password_reset",
    nextState: { email: target.email },
  });

  return { ok: true };
}
