"use client";

import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

export default function OpsModerationError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("ops.moderation");

  return (
    <main className="mx-auto flex w-full flex-1 max-w-5xl items-center justify-center px-4 sm:px-6 pb-28">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card px-5 py-10 text-center space-y-3">
        <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <HugeiconsIcon
            icon={Alert02Icon}
            size={22}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">
            {t("errorTitle")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("errorDescription")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={reset}
          className="h-11 rounded-full px-5 text-sm font-semibold"
        >
          {t("retry")}
        </Button>
      </div>
    </main>
  );
}
