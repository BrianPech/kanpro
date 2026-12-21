"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function CandidateDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[CandidateDashboardError]", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h2 className="text-xl font-bold text-foreground">
        Algo salió mal al cargar esta sección
      </h2>
      <p className="text-sm text-muted-foreground">
        Intenta recargar la vista. Si el problema persiste, vuelve al inicio de tu portal.
      </p>
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <Button
          type="button"
          onClick={() => reset()}
          className="min-h-[48px] px-6 font-semibold cursor-pointer"
        >
          Reintentar
        </Button>
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link href="/dashboard/candidate" />}
          className="min-h-[48px] px-6 font-semibold"
        >
          Volver al inicio
        </Button>
      </div>
    </div>
  );
}
