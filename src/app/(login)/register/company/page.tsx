import React from "react";
import Link from "next/link";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { CompanyRegisterForm } from "@/modules/auth/components/company-register-form";

export default function CompanyRegisterPage() {
  return (
    <AuthShell
      headerRight={
        <div className="flex items-center justify-end gap-1.5 text-[14px] leading-[20px]">
          <span className="hidden xs:inline sm:inline text-muted-foreground font-normal whitespace-nowrap">
            ¿Ya tienes cuenta?
          </span>
          <Link
            href="/login"
            className="min-h-12 inline-flex items-center px-2 font-semibold text-link hover:underline underline-offset-4 transition-colors whitespace-nowrap rounded-lg"
          >
            Inicia sesión
          </Link>
        </div>
      }
    >
      <CompanyRegisterForm />
    </AuthShell>
  );
}
