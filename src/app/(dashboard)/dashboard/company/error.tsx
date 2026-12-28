"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CompanyDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[CompanyDashboardError]", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[55vh] px-4 py-12 text-center">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-4">
        <div className="mx-auto size-12 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">
            Ocurrió un problema al cargar esta sección
          </h2>
          <p className="text-sm text-muted-foreground">
            Intenta recargar la vista. Si el problema persiste, vuelve al inicio del panel.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <Button
            type="button"
            onClick={reset}
            className="w-full sm:w-auto min-h-12 sm:min-h-9 gap-2 cursor-pointer"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Reintentar</span>
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/dashboard/company" />}
            className="w-full sm:w-auto min-h-12 sm:min-h-9 gap-2 cursor-pointer"
          >
            <Home className="size-4" aria-hidden="true" />
            <span>Ir al inicio</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
