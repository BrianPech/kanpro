"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  OPS_LOCALE_COOKIE,
  SUPPORTED_LOCALES,
  type OpsLocale,
} from "@/i18n/config";

const setOpsLocaleSchema = z.enum(SUPPORTED_LOCALES);

export type SetOpsLocaleResult =
  | { success: true; data: OpsLocale }
  | { success: false; error: string };

export async function setOpsLocaleAction(
  locale: unknown
): Promise<SetOpsLocaleResult> {
  const parsed = setOpsLocaleSchema.safeParse(locale);
  if (!parsed.success) {
    return { success: false, error: "Idioma no válido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autenticado." };
  }

  const cookieStore = await cookies();
  cookieStore.set(OPS_LOCALE_COOKIE, parsed.data, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  revalidatePath("/ops", "layout");
  return { success: true, data: parsed.data };
}
