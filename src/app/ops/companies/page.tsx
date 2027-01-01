import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Empresas",
};

export default function OpsCompaniesPage() {
  return (
    <main className="mx-auto flex w-full flex-1 max-w-5xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Empresas</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Módulo de empresas en construcción.
      </p>
    </main>
  );
}
