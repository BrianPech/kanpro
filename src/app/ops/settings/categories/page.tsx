import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { listOpsCategories } from "@/modules/ops/services/ops-categories.service";
import { OpsCategoriesView } from "@/modules/ops/components/settings/ops-categories-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.categories");
  return { title: t("title") };
}

export default async function OpsCategoriesPage() {
  const supabase = await createClient();
  const categories = await listOpsCategories(supabase);

  return <OpsCategoriesView initialCategories={categories} />;
}
