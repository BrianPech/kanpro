import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Usuarios",
};

export default function OpsUsersPage() {
  return (
    <main className="mx-auto flex w-full flex-1 max-w-5xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Usuarios</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Módulo de usuarios en construcción.
      </p>
    </main>
  );
}
