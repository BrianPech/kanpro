"use client";

import * as React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[global-error]", error);
  }, [error]);

  return (
    <html lang="es-MX">
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
          <h1 className="text-xl font-semibold tracking-tight">
            Ocurrió un error inesperado
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            El incidente ya fue registrado. Puedes intentar recargar la vista.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground cursor-pointer"
          >
            Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}
