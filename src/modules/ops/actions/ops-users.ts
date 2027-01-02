"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/seo";
import {
  blockOpsUserSchema,
  listOpsUsersSchema,
  opsUserIdSchema,
} from "../schemas/users.schema";
import {
  blockOpsUser,
  listOpsUsers,
  revokeOpsUserSessions,
  sendOpsUserPasswordReset,
  unblockOpsUser,
  type OpsUsersPageResult,
} from "../services/ops-users.service";

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string };

async function requireAuthorizedAdminActor() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false as const, error: "No autenticado." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin" || profile.status === "suspended") {
    return { ok: false as const, error: "Acceso denegado." };
  }

  return { ok: true as const, actorId: user.id, supabase };
}

export async function listOpsUsersAction(
  rawInput: unknown
): Promise<ActionResult<OpsUsersPageResult>> {
  const parsed = listOpsUsersSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Parámetros de búsqueda inválidos." };
  }

  try {
    const auth = await requireAuthorizedAdminActor();
    if (!auth.ok) return { success: false, error: auth.error };

    const adminClient = createAdminClient();
    const result = await listOpsUsers(adminClient, parsed.data);
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function sendOpsUserResetLinkAction(
  rawInput: unknown
): Promise<ActionResult<null>> {
  const parsed = opsUserIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Usuario inválido." };
  }

  try {
    const auth = await requireAuthorizedAdminActor();
    if (!auth.ok) return { success: false, error: auth.error };

    const adminClient = createAdminClient();
    const redirectTo = `${getSiteUrl()}/reset-password`;
    const result = await sendOpsUserPasswordReset(
      adminClient,
      auth.actorId,
      parsed.data.userId,
      redirectTo
    );

    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    return { success: true, data: null };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function revokeOpsUserSessionsAction(
  rawInput: unknown
): Promise<ActionResult<null>> {
  const parsed = opsUserIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Usuario inválido." };
  }

  try {
    const auth = await requireAuthorizedAdminActor();
    if (!auth.ok) return { success: false, error: auth.error };

    const adminClient = createAdminClient();
    const result = await revokeOpsUserSessions(
      adminClient,
      auth.actorId,
      parsed.data.userId
    );

    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    return { success: true, data: null };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function blockOpsUserAction(
  rawInput: unknown
): Promise<ActionResult<{ isBlocked: true }>> {
  const parsed = blockOpsUserSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: "Ingresa un motivo válido de al menos 5 caracteres.",
    };
  }

  try {
    const auth = await requireAuthorizedAdminActor();
    if (!auth.ok) return { success: false, error: auth.error };

    const adminClient = createAdminClient();
    const result = await blockOpsUser(
      adminClient,
      auth.actorId,
      parsed.data.userId,
      parsed.data.reason
    );

    if (!result.ok) {
      return { success: false, error: result.detail, code: result.code };
    }

    revalidatePath("/ops/users");
    revalidatePath(`/ops/users/${parsed.data.userId}`);
    return { success: true, data: { isBlocked: true } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function unblockOpsUserAction(
  rawInput: unknown
): Promise<ActionResult<{ isBlocked: false }>> {
  const parsed = opsUserIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Usuario inválido." };
  }

  try {
    const auth = await requireAuthorizedAdminActor();
    if (!auth.ok) return { success: false, error: auth.error };

    const adminClient = createAdminClient();
    const result = await unblockOpsUser(
      adminClient,
      auth.actorId,
      parsed.data.userId
    );

    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops/users");
    revalidatePath(`/ops/users/${parsed.data.userId}`);
    return { success: true, data: { isBlocked: false } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
