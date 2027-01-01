import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export interface OpsCategoryItem {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  vacancyCount: number;
}

export function slugifyCategoryName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function countVacanciesForCategories(
  categories: ReadonlyArray<{ id: string; name: string; slug: string; is_active: boolean }>,
  vacancies: ReadonlyArray<{ category_id: string | null; category: string | null }>
): OpsCategoryItem[] {
  const byId = new Map<string, number>();
  const nameToId = new Map<string, string>();

  for (const cat of categories) {
    byId.set(cat.id, 0);
    nameToId.set(cat.name.trim().toLowerCase(), cat.id);
  }

  for (const vac of vacancies) {
    if (vac.category_id && byId.has(vac.category_id)) {
      byId.set(vac.category_id, (byId.get(vac.category_id) ?? 0) + 1);
      continue;
    }
    const normalizedName = vac.category?.trim().toLowerCase();
    if (normalizedName) {
      const matchedId = nameToId.get(normalizedName);
      if (matchedId) {
        byId.set(matchedId, (byId.get(matchedId) ?? 0) + 1);
      }
    }
  }

  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    isActive: cat.is_active,
    vacancyCount: byId.get(cat.id) ?? 0,
  }));
}

export async function listOpsCategories(
  supabase: SupabaseClient<Database>
): Promise<OpsCategoryItem[]> {
  const [categoriesRes, vacanciesRes] = await Promise.all([
    supabase
      .from("job_categories")
      .select("id, name, slug, is_active")
      .order("is_active", { ascending: false })
      .order("name", { ascending: true }),
    supabase.from("vacancies").select("category_id, category"),
  ]);

  if (categoriesRes.error || !categoriesRes.data) {
    return [];
  }

  return countVacanciesForCategories(
    categoriesRes.data,
    vacanciesRes.data ?? []
  );
}

export async function createOpsCategory(
  supabase: SupabaseClient<Database>,
  name: string
): Promise<{ ok: true; data: OpsCategoryItem } | { ok: false; code: "duplicate" | "failed"; detail: string }> {
  const trimmed = name.trim();
  const slug = slugifyCategoryName(trimmed);
  if (!slug) {
    return { ok: false, code: "failed", detail: "Nombre inválido." };
  }

  const { data, error } = await supabase
    .from("job_categories")
    .insert({ name: trimmed, slug, is_active: true })
    .select("id, name, slug, is_active")
    .single();

  if (error || !data) {
    const isDuplicate = error?.code === "23505";
    return {
      ok: false,
      code: isDuplicate ? "duplicate" : "failed",
      detail: error?.message ?? "No se pudo crear la categoría.",
    };
  }

  return {
    ok: true,
    data: {
      id: data.id,
      name: data.name,
      slug: data.slug,
      isActive: data.is_active,
      vacancyCount: 0,
    },
  };
}

export async function renameOpsCategory(
  supabase: SupabaseClient<Database>,
  id: string,
  name: string
): Promise<{ ok: true; data: { id: string; name: string; slug: string } } | { ok: false; code: "duplicate" | "failed"; detail: string }> {
  const trimmed = name.trim();
  const slug = slugifyCategoryName(trimmed);
  if (!slug) {
    return { ok: false, code: "failed", detail: "Nombre inválido." };
  }

  const { data, error } = await supabase
    .from("job_categories")
    .update({ name: trimmed, slug })
    .eq("id", id)
    .select("id, name, slug")
    .single();

  if (error || !data) {
    const isDuplicate = error?.code === "23505";
    return {
      ok: false,
      code: isDuplicate ? "duplicate" : "failed",
      detail: error?.message ?? "No se pudo renombrar la categoría.",
    };
  }

  return { ok: true, data };
}

export async function toggleOpsCategoryActive(
  supabase: SupabaseClient<Database>,
  id: string,
  isActive: boolean
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { error } = await supabase
    .from("job_categories")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    return { ok: false, detail: error.message };
  }

  return { ok: true };
}

export async function deleteOrDeactivateOpsCategory(
  supabase: SupabaseClient<Database>,
  id: string
): Promise<
  | { ok: true; action: "deleted" | "deactivated" }
  | { ok: false; detail: string }
> {
  const { data: category } = await supabase
    .from("job_categories")
    .select("id, name")
    .eq("id", id)
    .maybeSingle();

  if (!category) {
    return { ok: false, detail: "Categoría no encontrada." };
  }

  const { count: byIdCount } = await supabase
    .from("vacancies")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id);

  const { count: byNameCount } = await supabase
    .from("vacancies")
    .select("id", { count: "exact", head: true })
    .is("category_id", null)
    .eq("category", category.name);

  const totalVacancies = (byIdCount ?? 0) + (byNameCount ?? 0);

  if (totalVacancies > 0) {
    const { error } = await supabase
      .from("job_categories")
      .update({ is_active: false })
      .eq("id", id);

    if (error) {
      return { ok: false, detail: error.message };
    }
    return { ok: true, action: "deactivated" };
  }

  const { error } = await supabase
    .from("job_categories")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, detail: error.message };
  }

  return { ok: true, action: "deleted" };
}
