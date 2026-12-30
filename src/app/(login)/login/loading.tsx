import React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";
import { AuthShell } from "@/modules/auth/components/auth-shell";

export default function LoginLoading() {
  return (
    <AuthShell hideHeaderLogo topAccent>
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-3 py-12"
      >
        <HugeiconsIcon
          icon={Loading03Icon}
          size={32}
          strokeWidth={2}
          aria-hidden="true"
          className="text-primary animate-spin"
        />
        <span className="text-sm font-medium text-muted-foreground">
          Cargando…
        </span>
      </div>
    </AuthShell>
  );
}
