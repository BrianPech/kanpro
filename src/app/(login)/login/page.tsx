import React, { Suspense } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { LoginForm } from "@/modules/auth/components/login-form";
import { Loader2 } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <AuthShell
      hideHeaderLogo
      topAccent
      headerLeft={
        <Link
          href="/"
          aria-label="Volver al inicio"
          className="-ml-2 inline-flex items-center justify-center sm:justify-start gap-1.5 min-h-12 min-w-12 sm:px-2 rounded-lg text-sm font-medium text-foreground/80 hover:text-foreground transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <HugeiconsIcon
            icon={ArrowLeft02Icon}
            size={22}
            strokeWidth={1.8}
            aria-hidden="true"
            className="shrink-0"
          />
          <span className="hidden sm:inline">Volver al inicio</span>
        </Link>
      }
    >
      <Suspense
        fallback={
          <div className="flex flex-col items-center justify-center p-4">
            <Loader2 className="h-10 w-10 text-primary animate-spin" />
            <p className="text-sm font-semibold text-muted-foreground mt-4 animate-pulse">
              Cargando inicio de sesión...
            </p>
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
