import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Moderación",
};

export default function OpsModerationPage() {
  return (
    <main className="mx-auto flex w-full flex-1 max-w-5xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Moderación</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Módulo de moderación en construcción.
      </p>
    </main>
  );
}
