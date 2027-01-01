import React from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon, Building03Icon } from "@hugeicons/core-free-icons";
import { createClient } from "@/lib/supabase/server";
import { getOpsCompanyRegistrationConfig } from "@/modules/ops/services/ops-platform-settings.service";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { CompanyRegisterForm } from "@/modules/auth/components/company-register-form";

export default async function CompanyRegisterPage() {
  const supabase = await createClient();
  const registrationConfig = await getOpsCompanyRegistrationConfig(supabase);

  return (
    <AuthShell
      hideHeaderLogo
      hideFooter
      alignTop
      topAccent
      headerLeft={
        <Link
          href="/register"
          aria-label="Volver a elegir perfil"
          className="-ml-2 inline-flex items-center justify-center min-h-12 min-w-12 rounded-lg text-foreground/80 hover:text-foreground transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <HugeiconsIcon
            icon={ArrowLeft02Icon}
            size={22}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </Link>
      }
      headerRight={
        <Link
          href="/login"
          className="min-h-12 inline-flex items-center px-2 text-sm font-semibold text-link hover:underline underline-offset-4 transition-colors whitespace-nowrap rounded-lg"
        >
          Inicia sesión
        </Link>
      }
    >
      {registrationConfig.open ? (
        <CompanyRegisterForm />
      ) : (
        <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-muted text-foreground">
            <HugeiconsIcon
              icon={Building03Icon}
              size={22}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <h1 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
            Registro de empresas cerrado
          </h1>
          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
            {registrationConfig.closedMessage}
          </p>
        </div>
      )}
    </AuthShell>
  );
}
