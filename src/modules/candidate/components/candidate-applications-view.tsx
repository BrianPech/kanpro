"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  File01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import {
  ChevronRight,
  ExternalLink,
  MoreHorizontal,
} from "@/components/ui/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { respondToInterviewAction } from "../actions/interviews";
import { withdrawApplicationAction } from "../actions/applications";
import { RescheduleInterviewModal } from "./interviews/reschedule-interview-modal";
import type {
  CandidateApplication,
  CandidateDashboardData,
} from "../services/candidate-dashboard";
import {
  APPLICATION_STAGES,
  formatInterviewDateParts,
  resolveApplicationStage,
  type ApplicationStageInfo,
} from "../utils/application-stages";

interface CandidateApplicationsViewProps {
  initialData: CandidateDashboardData;
}

type FilterTab = "active" | "finished";

interface EnrichedApplication {
  app: CandidateApplication;
  stage: ApplicationStageInfo;
  isWhatsAppOnly: boolean;
}

function formatRelativeChange(isoDate?: string | null): string {
  if (!isoDate) return "reciente";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "reciente";

  const diffMs = Date.now() - parsed.getTime();
  const diffDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return "hoy";
  if (diffDays === 1) return "ayer";
  if (diffDays < 30) return `hace ${diffDays} días`;
  return parsed.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

function StageDots({ step, isFinished }: { step: number; isFinished: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-0 w-28"
    >
      {APPLICATION_STAGES.map((s, idx) => {
        const filled = isFinished || s.step <= step;
        const isLast = idx === APPLICATION_STAGES.length - 1;
        const lineFilled = isFinished || s.step < step;
        return (
          <React.Fragment key={s.step}>
            <span
              className={cn(
                "size-2.5 rounded-full shrink-0",
                filled
                  ? "bg-primary"
                  : "border border-muted-foreground/45 bg-background"
              )}
            />
            {!isLast && (
              <span
                className={cn(
                  "h-[2px] flex-1",
                  lineFilled ? "bg-primary" : "bg-border"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function ApplicationCard({
  item,
  onSelect,
}: {
  item: EnrichedApplication;
  onSelect: (item: EnrichedApplication) => void;
}) {
  const { app, stage, isWhatsAppOnly } = item;
  const zoneShort = app.zone?.trim() || app.location?.split(",")[0]?.trim() || "";
  const relativeDate = formatRelativeChange(app.created_at);

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-label={`${app.position} en ${app.company}: ${isWhatsAppOnly ? "Enviada por WhatsApp" : stage.label}`}
      className="flex w-full cursor-pointer flex-col gap-2.5 rounded-2xl border border-border bg-card p-3.5 text-left active:bg-muted/60 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* Cabecera: logo/iniciales + puesto + empresa · zona + chevron */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <Avatar className="size-9 rounded-xl border border-border/60 shrink-0 mt-0.5 after:hidden">
            {app.logoUrl ? (
              <AvatarImage
                src={app.logoUrl}
                alt=""
                className="rounded-xl object-cover"
              />
            ) : null}
            <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-xs font-semibold">
              {app.companyInitials}
            </AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 flex-1 flex-col">
            <h2 className="truncate text-[15px] font-semibold leading-5 text-foreground">
              {app.position}
            </h2>
            <p className="truncate text-xs leading-4 text-muted-foreground mt-0.5">
              {app.company}
              {zoneShort ? ` · ${zoneShort}` : ""}
            </p>
          </div>
        </div>

        <ChevronRight
          aria-hidden="true"
          className="mt-1 size-4 shrink-0 text-muted-foreground"
        />
      </div>

      {/* Progreso por puntos (solo en procesos dentro de K'anPro, nunca en WhatsApp) */}
      {!isWhatsAppOnly && !stage.isRejected && (
        <StageDots step={stage.step} isFinished={stage.isFinished} />
      )}

      {/* Etapa actual + fecha del último cambio */}
      <div className="flex items-center justify-between gap-2 text-xs leading-4">
        <span
          className={cn(
            "font-medium truncate",
            isWhatsAppOnly
              ? "text-muted-foreground"
              : stage.isRejected
                ? "text-muted-foreground"
                : stage.isFinished
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-primary"
          )}
        >
          {isWhatsAppOnly ? "Enviada por WhatsApp" : stage.label}
          <span className="font-normal text-muted-foreground">
            {" "}
            · {relativeDate}
          </span>
        </span>
      </div>
    </button>
  );
}

function InterviewResponseActions({
  app,
  onCompleted,
}: {
  app: CandidateApplication;
  onCompleted: () => void;
}) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [isRescheduleOpen, setIsRescheduleOpen] = React.useState(false);

  const handleConfirm = async () => {
    setIsConfirming(true);
    try {
      const res = await respondToInterviewAction({
        applicationId: app.id,
        response: "confirm",
      });
      if (!res.success) {
        toast.error(res.error || "No se pudo confirmar la entrevista.");
        return;
      }
      toast.success("Asistencia confirmada");
      router.refresh();
      onCompleted();
    } catch {
      toast.error("Error inesperado al confirmar la entrevista.");
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={handleConfirm}
        disabled={isConfirming}
        className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
      >
        {isConfirming ? "Confirmando..." : "Confirmar asistencia"}
      </button>
      <button
        type="button"
        onClick={() => setIsRescheduleOpen(true)}
        className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-sm font-semibold text-foreground transition-colors active:bg-muted"
      >
        Solicitar reprogramación
      </button>
      <RescheduleInterviewModal
        isOpen={isRescheduleOpen}
        onOpenChange={setIsRescheduleOpen}
        applicationId={app.id}
        currentDate={app.interviewDetails?.date}
        currentTime={app.interviewDetails?.time}
        companyName={app.company}
        vacancyTitle={app.position}
        onSuccess={() => {
          router.refresh();
          onCompleted();
        }}
      />
    </div>
  );
}

function ApplicationDetailSheet({
  selected,
  onClose,
}: {
  selected: EnrichedApplication | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isWithdrawConfirmOpen, setIsWithdrawConfirmOpen] =
    React.useState(false);
  const [isWithdrawing, setIsWithdrawing] = React.useState(false);

  const interviewParts = selected
    ? formatInterviewDateParts(selected.app.interviewDetails)
    : null;

  const handleConfirmWithdraw = async () => {
    if (!selected || isWithdrawing) return;
    setIsWithdrawing(true);
    try {
      const res = await withdrawApplicationAction({
        applicationId: selected.app.id,
      });
      if (!res.success) {
        toast.error(res.error || "No se pudo retirar la postulación.");
        return;
      }
      toast.success("Postulación retirada");
      setIsWithdrawConfirmOpen(false);
      router.refresh();
      onClose();
    } catch {
      toast.error("Error inesperado al retirar la postulación.");
    } finally {
      setIsWithdrawing(false);
    }
  };

  return (
    <>
      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto w-full max-w-[480px] max-h-[88dvh] overflow-y-auto rounded-t-3xl border-t border-border bg-background px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom,0px))] shadow-xl"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30"
          />

          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="text-lg font-semibold text-foreground">
              Tu postulación
            </SheetTitle>

            <div className="-mr-2 flex items-center gap-0.5 shrink-0">
              {selected && !selected.stage.isFinished && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <button
                        type="button"
                        aria-label="Más opciones"
                        className="inline-flex size-12 cursor-pointer items-center justify-center rounded-full text-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    }
                  >
                    <MoreHorizontal aria-hidden="true" className="size-5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="z-[70] rounded-xl">
                    <DropdownMenuItem
                      onClick={() => setIsWithdrawConfirmOpen(true)}
                      className="min-h-11 text-sm font-medium text-destructive focus:text-destructive cursor-pointer"
                    >
                      Retirar postulación
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <SheetClose
                render={
                  <button
                    type="button"
                    aria-label="Cerrar detalle"
                    className="inline-flex size-12 cursor-pointer items-center justify-center rounded-full text-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                }
              >
                <HugeiconsIcon
                  icon={Cancel01Icon}
                  size={20}
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </SheetClose>
            </div>
          </div>

          {selected && (
            <div className="mt-4 flex flex-col gap-5">
              {/* Identidad de la vacante */}
              <div className="flex items-start gap-3">
                <Avatar className="size-11 rounded-xl border border-border/60 shrink-0 after:hidden">
                  {selected.app.logoUrl ? (
                    <AvatarImage
                      src={selected.app.logoUrl}
                      alt=""
                      className="rounded-xl object-cover"
                    />
                  ) : null}
                  <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-xs font-semibold">
                    {selected.app.companyInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="text-base font-semibold leading-5 text-foreground">
                    {selected.app.position}
                  </p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {selected.app.company}
                  </p>
                </div>
              </div>

              {/* Estado / Línea de tiempo */}
              {selected.isWhatsAppOnly ? (
                <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Enviada por WhatsApp
                  </p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Esta empresa gestiona sus postulaciones directamente por
                    WhatsApp, por lo que el avance no se refleja aquí.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Estado actual
                    </span>
                    <span
                      className={cn(
                        "text-xs font-semibold",
                        selected.stage.isRejected
                          ? "text-muted-foreground"
                          : "text-primary"
                      )}
                    >
                      {selected.stage.label}
                    </span>
                  </div>

                  <ol className="relative flex flex-col">
                    {APPLICATION_STAGES.map((stageItem, idx) => {
                      const isHired =
                        selected.stage.isFinished && !selected.stage.isRejected;
                      const isRejected = selected.stage.isRejected;
                      const isCompleted = isRejected
                        ? stageItem.step <= selected.stage.step
                        : isHired || stageItem.step < selected.stage.step;
                      const isCurrent =
                        !isRejected &&
                        !isHired &&
                        stageItem.step === selected.stage.step;
                      const isLast = idx === APPLICATION_STAGES.length - 1;
                      const connectorDone = isRejected
                        ? stageItem.step <= selected.stage.step
                        : stageItem.step < selected.stage.step;

                      return (
                        <li
                          key={stageItem.step}
                          aria-current={isCurrent ? "step" : undefined}
                          className="relative flex items-start gap-3 pb-4 last:pb-0"
                        >
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className={cn(
                                "absolute left-[7px] top-[16px] bottom-0 w-[2px]",
                                connectorDone ? "bg-primary" : "bg-border"
                              )}
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "relative z-10 mt-1 size-4 rounded-full shrink-0",
                              isCompleted || isCurrent
                                ? "bg-primary"
                                : "border-2 border-border bg-background"
                            )}
                          />
                          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                            <span
                              className={cn(
                                "text-sm leading-5",
                                isCurrent || isCompleted
                                  ? "font-semibold text-foreground"
                                  : "text-muted-foreground"
                              )}
                            >
                              {stageItem.label}
                            </span>
                            {isCurrent && (
                              <span className="text-xs font-medium text-primary">
                                Actual
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Datos de entrevista si existen */}
              {selected.stage.step === 3 &&
                !selected.stage.isRejected &&
                selected.app.interviewDetails && (
                  <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-2 text-sm">
                    <p className="font-semibold text-foreground">
                      Detalles de la entrevista
                    </p>
                    {interviewParts && (
                      <p className="text-muted-foreground">
                        {interviewParts.dateLine}
                        {interviewParts.timeLine
                          ? ` · ${interviewParts.timeLine}`
                          : ""}
                        {interviewParts.modalityLine
                          ? ` · ${interviewParts.modalityLine}`
                          : ""}
                      </p>
                    )}
                    {selected.app.interviewDetails.locationOrLink && (
                      <div>
                        {/^https?:\/\//i.test(
                          selected.app.interviewDetails.locationOrLink
                        ) ? (
                          <a
                            href={selected.app.interviewDetails.locationOrLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-all font-medium text-primary underline"
                          >
                            {selected.app.interviewDetails.locationOrLink}
                          </a>
                        ) : (
                          <p className="text-muted-foreground">
                            {selected.app.interviewDetails.locationOrLink}
                          </p>
                        )}
                      </div>
                    )}
                    {selected.app.interviewDetails.notes && (
                      <p className="text-xs text-muted-foreground">
                        {selected.app.interviewDetails.notes}
                      </p>
                    )}

                    {(!selected.app.interviewDetails.status ||
                      selected.app.interviewDetails.status === "pending") && (
                      <div className="pt-2">
                        <InterviewResponseActions
                          app={selected.app}
                          onCompleted={onClose}
                        />
                      </div>
                    )}
                  </div>
                )}

              {/* Enlace a la vacante */}
              {selected.app.vacancy_id && (
                <Link
                  href={`/dashboard/candidate/vacancies/${selected.app.vacancy_id}`}
                  onClick={onClose}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-semibold text-foreground active:bg-muted transition-colors"
                >
                  <span>Ver vacante</span>
                  <ExternalLink aria-hidden="true" className="size-4" />
                </Link>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Confirmación de retiro */}
      <AlertDialog
        open={isWithdrawConfirmOpen}
        onOpenChange={setIsWithdrawConfirmOpen}
      >
        <AlertDialogContent className="z-[80] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Retirar postulación?</AlertDialogTitle>
            <AlertDialogDescription>
              Tu postulación para &quot;{selected?.app.position}&quot; se
              marcará como retirada y la empresa dejará de verla en su proceso.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isWithdrawing}
              onClick={handleConfirmWithdraw}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isWithdrawing ? "Retirando..." : "Retirar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function CandidateApplicationsView({
  initialData,
}: CandidateApplicationsViewProps) {
  const [activeTab, setActiveTab] = React.useState<FilterTab>("active");
  const [selected, setSelected] = React.useState<EnrichedApplication | null>(
    null
  );

  const enriched = React.useMemo<EnrichedApplication[]>(
    () =>
      (initialData.applications ?? []).map((app) => ({
        app,
        stage: resolveApplicationStage(
          app.status,
          app.interviewDetails,
          app.progress,
          app.vacancyIsActive ?? true
        ),
        isWhatsAppOnly: app.preferredContactMethod === "whatsapp",
      })),
    [initialData.applications]
  );

  const activeItems = React.useMemo(
    () => enriched.filter((item) => !item.stage.isFinished),
    [enriched]
  );
  const finishedItems = React.useMemo(
    () => enriched.filter((item) => item.stage.isFinished),
    [enriched]
  );

  const visibleItems = activeTab === "active" ? activeItems : finishedItems;

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-4 pb-8 md:pb-0">
      {/* Título solo en escritorio (en móvil vive fijo en CandidateTopbar: Postulaciones 🔔) */}
      <h1 className="hidden md:block text-2xl font-bold tracking-tight text-foreground">
        Postulaciones
      </h1>

      {/* Control segmentado único: Activas | Finalizadas */}
      <div
        role="tablist"
        aria-label="Filtrar postulaciones"
        className="grid w-full max-w-[440px] grid-cols-2 gap-1 rounded-full border border-border bg-muted/50 p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "active"}
          onClick={() => setActiveTab("active")}
          className={cn(
            "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeTab === "active"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <span>Activas</span>
          <span className="tabular-nums opacity-85">{activeItems.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "finished"}
          onClick={() => setActiveTab("finished")}
          className={cn(
            "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeTab === "finished"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <span>Finalizadas</span>
          <span className="tabular-nums opacity-85">
            {finishedItems.length}
          </span>
        </button>
      </div>

      {/* Lista o estado vacío centrado sin tarjeta */}
      <section aria-label="Lista de postulaciones" className="w-full">
        {visibleItems.length === 0 ? (
          activeTab === "finished" ? (
            <div className="flex min-h-[48dvh] flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
              <HugeiconsIcon
                icon={File01Icon}
                size={32}
                strokeWidth={1.6}
                aria-hidden="true"
                className="text-muted-foreground/70"
              />
              <h2 className="text-base font-semibold text-foreground">
                Sin procesos finalizados
              </h2>
              <p className="max-w-[290px] text-sm leading-5 text-muted-foreground">
                Cuando concluya una postulación, aquí verás su resultado.
              </p>
            </div>
          ) : (
            <div className="flex min-h-[48dvh] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <HugeiconsIcon
                icon={File01Icon}
                size={32}
                strokeWidth={1.6}
                aria-hidden="true"
                className="text-muted-foreground/70"
              />
              <h2 className="text-base font-semibold text-foreground">
                Aún no tienes postulaciones
              </h2>
              <p className="max-w-[290px] text-sm leading-5 text-muted-foreground">
                Cuando te postules a una vacante, aquí verás su avance paso a
                paso.
              </p>
              <Link
                href="/dashboard/candidate"
                className="mt-1 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={18}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>Explorar vacantes</span>
              </Link>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 w-full">
            {visibleItems.map((item) => (
              <ApplicationCard
                key={item.app.id}
                item={item}
                onSelect={setSelected}
              />
            ))}
          </div>
        )}
      </section>

      <ApplicationDetailSheet
        selected={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
