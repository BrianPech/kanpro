import React from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { CompanyRegisterForm } from "@/modules/auth/components/company-register-form";

export default function CompanyRegisterPage() {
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
      <CompanyRegisterForm />
    </AuthShell>
  );
}
