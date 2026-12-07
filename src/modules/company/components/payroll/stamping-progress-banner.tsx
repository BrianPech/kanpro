"use client";

import React from "react";
import { CheckCircle2, Clock, Loader2, ShieldCheck, XCircle } from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { PayrollStampingJobSnapshot } from "../../services/payroll-stamping-job.service";

interface StampingProgressBannerProps {
  job: PayrollStampingJobSnapshot;
  isProcessing: boolean;
  onResume: () => void;
  onCancel: () => void;
  onDismiss: () => void;
}

export function StampingProgressBanner({
  job,
  isProcessing,
  onResume,
  onCancel,
  onDismiss,
}: StampingProgressBannerProps) {
  const isActive = job.status === "running" || job.status === "queued";

  return (
    <Card
      role="status"
      aria-live="polite"
      className="p-4 border-primary/30 bg-primary/5 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {isProcessing ? (
            <Loader2 className="size-4 text-primary animate-spin shrink-0" />
          ) : job.status === "completed" ? (
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          ) : job.status === "completed_with_errors" || job.status === "failed" ? (
            <XCircle className="size-4 text-destructive shrink-0" />
          ) : (
            <ShieldCheck className="size-4 text-primary shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
              {isProcessing
                ? `Timbrando nómina en lotes (${job.processedItems} de ${job.totalItems})`
                : job.status === "completed"
                  ? "Timbrado masivo CFDI 4.0 completado"
                  : job.status === "completed_with_errors"
                    ? "Timbrado masivo finalizado con incidencias"
                    : job.status === "cancelled"
                      ? "Timbrado masivo pausado / cancelado"
                      : "Timbrado masivo pendiente de reanudar"}
            </p>
            {job.lastError && (
              <p className="text-xs text-destructive truncate">{job.lastError}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Badge variant="outline" className="text-[11px] font-mono tabular-nums">
            {job.progressPercent}%
          </Badge>
          {isActive && isProcessing && (
            <Button size="sm" variant="outline" onClick={onCancel} className="h-8 text-xs">
              Cancelar
            </Button>
          )}
          {isActive && !isProcessing && (
            <Button size="sm" variant="default" onClick={onResume} className="h-8 text-xs">
              Reanudar
            </Button>
          )}
          {!isActive && (
            <Button size="sm" variant="ghost" onClick={onDismiss} className="h-8 text-xs">
              Cerrar
            </Button>
          )}
        </div>
      </div>

      {/* Barra de progreso */}
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${job.progressPercent}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="size-3.5 text-emerald-600" />
          <span>Timbrados: {job.stampedCount}</span>
        </span>
        {job.pendingCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5 text-amber-600" />
            <span>En proceso SAT: {job.pendingCount}</span>
          </span>
        )}
        {job.failedCount > 0 && (
          <span className="inline-flex items-center gap-1 text-destructive">
            <XCircle className="size-3.5" />
            <span>Con error: {job.failedCount}</span>
          </span>
        )}
        {job.skippedCount > 0 && <span>Ya timbrados: {job.skippedCount}</span>}
      </div>
    </Card>
  );
}
