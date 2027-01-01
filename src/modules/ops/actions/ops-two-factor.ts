"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  enrollOpsTwoFactorSchema,
  unenrollOpsTwoFactorSchema,
  verifyOpsTwoFactorSchema,
} from "../schemas/two-factor.schema";
import {
  disableAllOpsTwoFactor,
  listOpsTwoFactorFactors,
  removeOpsTwoFactorFactor,
  startOpsTwoFactorEnrollment,
  verifyOpsTwoFactorEnrollment,
  type OpsTwoFactorEnrollment,
  type OpsTwoFactorItem,
} from "../services/ops-two-factor.service";

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

async function getAuthorizedAdminSupabase() {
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

  return { ok: true as const, supabase };
}

export async function enrollOpsTwoFactorAction(
  rawInput?: unknown
): Promise<ActionResult<OpsTwoFactorEnrollment>> {
  const parsed = enrollOpsTwoFactorSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    return { success: false, error: "Datos inválidos." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await startOpsTwoFactorEnrollment(
      auth.supabase.auth.mfa,
      parsed.data.friendlyName
    );
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    return { success: true, data: result.data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function verifyOpsTwoFactorAction(
  rawInput: unknown
): Promise<ActionResult<OpsTwoFactorItem[]>> {
  const parsed = verifyOpsTwoFactorSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Código de 6 dígitos inválido." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await verifyOpsTwoFactorEnrollment(
      auth.supabase.auth.mfa,
      parsed.data.factorId,
      parsed.data.code
    );
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    const factors = await listOpsTwoFactorFactors(auth.supabase.auth.mfa);
    revalidatePath("/ops/settings/two-factor");
    return { success: true, data: factors };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function removeOpsTwoFactorFactorAction(
  rawInput: unknown
): Promise<ActionResult<OpsTwoFactorItem[]>> {
  const parsed = unenrollOpsTwoFactorSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Factor inválido." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await removeOpsTwoFactorFactor(
      auth.supabase.auth.mfa,
      parsed.data.factorId
    );
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    const factors = await listOpsTwoFactorFactors(auth.supabase.auth.mfa);
    revalidatePath("/ops/settings/two-factor");
    return { success: true, data: factors };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function disableOpsTwoFactorAction(): Promise<
  ActionResult<OpsTwoFactorItem[]>
> {
  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await disableAllOpsTwoFactor(auth.supabase.auth.mfa);
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops/settings/two-factor");
    return { success: true, data: [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
