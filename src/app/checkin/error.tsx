"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function CheckinError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[CheckinError]", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-100">
      <div className="max-w-md space-y-4">
        <h1 className="text-xl font-bold">Error al cargar el checador</h1>
        <p className="text-sm text-slate-400">
          No fue posible procesar el código QR en este momento. Intenta escanear de nuevo.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button type="button" onClick={() => reset()} className="min-h-[48px] px-6">
            Reintentar
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/dashboard/candidate" />}
            className="min-h-[48px] px-6"
          >
            Ir a mi portal
          </Button>
        </div>
      </div>
    </main>
  );
}
