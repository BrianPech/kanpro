import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Wrench01Icon } from "@hugeicons/core-free-icons";
import { createClient } from "@/lib/supabase/server";
import { getOpsMaintenanceConfig } from "@/modules/ops/services/ops-platform-settings.service";

export const metadata: Metadata = {
  title: "En mantenimiento",
  robots: {
    index: false,
    follow: false,
  },
};

function formatEstimatedEnd(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function MaintenancePage() {
  const supabase = await createClient();
  const config = await getOpsMaintenanceConfig(supabase);

  if (!config.enabled) {
    redirect("/");
  }

  const estimatedEnd = formatEstimatedEnd(config.estimatedEnd);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col items-center justify-center px-6 py-12 text-center">
      <div className="w-full rounded-3xl border border-border bg-card px-6 py-10 shadow-sm">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <HugeiconsIcon
            icon={Wrench01Icon}
            size={26}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </span>

        <h1 className="mt-5 text-xl font-semibold tracking-tight text-foreground">
          Estamos en mantenimiento
        </h1>

        <p className="mx-auto mt-2.5 max-w-sm whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
          {config.message}
        </p>

        {estimatedEnd ? (
          <p className="mt-5 inline-flex items-center rounded-full bg-muted px-3.5 py-1.5 text-xs font-medium text-foreground">
            Regreso estimado: {estimatedEnd}
          </p>
        ) : null}
      </div>

      <Link
        href="/login?redirectTo=%2Fops"
        className="mt-6 inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md px-2"
      >
        Acceso administrativo
      </Link>
    </main>
  );
}
