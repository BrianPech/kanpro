"use client";

import * as React from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Flag01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { createReportAction } from "@/modules/ops/actions/ops-moderation";
import {
  REPORT_REASONS,
  type ReportReason,
  type ReportTargetType,
} from "@/modules/ops/schemas/moderation.schema";

const REASON_LABELS: Record<ReportReason, string> = {
  illegal: "Contenido ilegal",
  fraud: "Fraude o estafa",
  harassment: "Acoso o abuso",
  spam: "Spam o duplicado",
  inaccurate: "Información engañosa",
  other: "Otro motivo",
};

const TARGET_TITLES: Record<ReportTargetType, string> = {
  vacancy: "Reportar vacante",
  company: "Reportar empresa",
  profile: "Reportar perfil",
};

export interface ReportButtonProps {
  targetType: ReportTargetType;
  targetId: string;
  label?: string;
  iconOnly?: boolean;
  className?: string;
}

export function ReportButton({
  targetType,
  targetId,
  label,
  iconOnly = false,
  className,
}: ReportButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState<ReportReason | null>(null);
  const [comment, setComment] = React.useState("");
  const [isPending, startTransition] = React.useTransition();

  const title = label ?? TARGET_TITLES[targetType];
  const canSubmit = reason !== null && !isPending;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason || isPending) return;

    startTransition(async () => {
      const result = await createReportAction({
        targetType,
        targetId,
        reason,
        comment: comment.trim() || undefined,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setOpen(false);
      setReason(null);
      setComment("");
      toast.success("Reporte enviado. Nuestro equipo lo revisará.");
    });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <button
            type="button"
            aria-label={title}
            className={cn(
              iconOnly
                ? "inline-flex size-12 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                : "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
              className
            )}
          />
        }
      >
        <HugeiconsIcon
          icon={Flag01Icon}
          size={iconOnly ? 18 : 15}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        {!iconOnly ? <span>{title}</span> : null}
      </SheetTrigger>

      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
      >
        <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
          <SheetTitle className="text-base font-semibold text-foreground">
            {title}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Selecciona un motivo para enviar tu reporte de forma confidencial.
          </SheetDescription>
          <SheetClose
            render={
              <button
                type="button"
                aria-label="Cerrar"
                className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
              />
            }
          >
            <HugeiconsIcon
              icon={Cancel01Icon}
              size={20}
              strokeWidth={2}
              aria-hidden="true"
            />
          </SheetClose>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto space-y-4 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              ¿Cuál es el motivo?
            </p>
            <div className="grid gap-1.5">
              {REPORT_REASONS.map((option) => {
                const selected = reason === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setReason(option)}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 text-left text-sm font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:bg-muted/50"
                    )}
                  >
                    <span>{REASON_LABELS[option]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`report-comment-${targetId}`}
              className="block text-xs font-medium text-muted-foreground"
            >
              Detalles adicionales (opcional)
            </label>
            <Textarea
              id={`report-comment-${targetId}`}
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Cuéntanos brevemente qué ocurrió..."
              className="min-h-20"
            />
          </div>

          <Button
            type="submit"
            disabled={!canSubmit}
            className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
          >
            {isPending ? "Enviando..." : "Enviar reporte"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
