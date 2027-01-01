"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  createOpsCategorySchema,
  deleteOpsCategorySchema,
  renameOpsCategorySchema,
  toggleOpsCategorySchema,
} from "../schemas/categories.schema";
import {
  createOpsCategory,
  deleteOrDeactivateOpsCategory,
  listOpsCategories,
  renameOpsCategory,
  toggleOpsCategoryActive,
  type OpsCategoryItem,
} from "../services/ops-categories.service";

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: "duplicate" | "failed" };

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

export async function createOpsCategoryAction(
  rawInput: unknown
): Promise<ActionResult<OpsCategoryItem[]>> {
  const parsed = createOpsCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Ingresa un nombre válido." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await createOpsCategory(auth.supabase, parsed.data.name);
    if (!result.ok) {
      return { success: false, error: result.detail, code: result.code };
    }

    const categories = await listOpsCategories(auth.supabase);
    revalidatePath("/ops/settings/categories");
    return { success: true, data: categories };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function renameOpsCategoryAction(
  rawInput: unknown
): Promise<ActionResult<OpsCategoryItem[]>> {
  const parsed = renameOpsCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Ingresa un nombre válido." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await renameOpsCategory(
      auth.supabase,
      parsed.data.id,
      parsed.data.name
    );
    if (!result.ok) {
      return { success: false, error: result.detail, code: result.code };
    }

    const categories = await listOpsCategories(auth.supabase);
    revalidatePath("/ops/settings/categories");
    return { success: true, data: categories };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function toggleOpsCategoryAction(
  rawInput: unknown
): Promise<ActionResult<OpsCategoryItem[]>> {
  const parsed = toggleOpsCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Datos inválidos." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await toggleOpsCategoryActive(
      auth.supabase,
      parsed.data.id,
      parsed.data.isActive
    );
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    const categories = await listOpsCategories(auth.supabase);
    revalidatePath("/ops/settings/categories");
    return { success: true, data: categories };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function deleteOpsCategoryAction(
  rawInput: unknown
): Promise<
  ActionResult<{ action: "deleted" | "deactivated"; categories: OpsCategoryItem[] }>
> {
  const parsed = deleteOpsCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Categoría inválida." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await deleteOrDeactivateOpsCategory(
      auth.supabase,
      parsed.data.id
    );
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    const categories = await listOpsCategories(auth.supabase);
    revalidatePath("/ops/settings/categories");
    return { success: true, data: { action: result.action, categories } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
