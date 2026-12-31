"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  ChevronRight,
  Copy,
  PauseCircle,
  Pencil,
  PlayCircle,
  Share2,
  Trash2,
  XCircle,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  useVacancyManager,
  type VacancyRow,
} from "@/modules/company/hooks/use-vacancy-manager";
import { cloneVacancyAction } from "@/modules/company/actions/vacancies";
import type { VacancyDetailData } from "@/modules/company/services/company-vacancies";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type VacancyDetailRecord = VacancyRow & {
  positions_available?: number | null;
  payment_frequency?: string | null;
  preferred_contact_method?: string | null;
  experience_required?: string | null;
  education_level?: string | null;
};

type VacancyStatusKey = "active" | "paused" | "closed" | "draft";

function resolveStatusKey(v: VacancyDetailRecord): VacancyStatusKey {
  const raw = (v.status || "").toLowerCase();
  if (raw.includes("borrador") || raw === "draft") return "draft";
  if (raw.includes("cerrad") || raw === "closed") return "closed";
  if (v.is_active || raw === "activa") return "active";
  return "paused";
}

const STATUS_BADGE_MAP: Record<
  VacancyStatusKey,
  { label: string; className: string; dotClassName: string }
> = {
  active: {
    label: "Activa",
    className: "bg-success text-success-foreground",
    dotClassName: "bg-emerald-600 dark:bg-emerald-400",
  },
  paused: {
    label: "Pausada",
    className: "bg-warning text-warning-foreground",
    dotClassName: "bg-amber-600 dark:bg-amber-400",
  },
  closed: {
    label: "Cerrada",
    className: "bg-muted text-muted-foreground",
    dotClassName: "bg-muted-foreground",
  },
  draft: {
    label: "Borrador",
    className:
      "bg-[#e8f2fb] text-[#184c78] dark:bg-[#213748] dark:text-[#abd6f5]",
    dotClassName: "bg-[#184c78] dark:bg-[#abd6f5]",
  },
};

const CONTACT_CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  platform: "Bandeja K'anPro",
  both: "WhatsApp y K'anPro",
};

const FREQUENCY_LABELS: Record<string, string> = {
  semanal: "Por semana",
  quincenal: "Por quincena",
  mensual: "Por mes",
};

const FREQUENCY_SHORT_LABELS: Record<string, string> = {
  semanal: "semanal",
  quincenal: "quincenal",
  mensual: "mensual",
};

/** Convierte HTML de plantilla o texto plano en texto legible respetando saltos de línea y listas. */
export function formatDescriptionText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(h[1-6]|p|div|section)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/(ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function formatPublishedRelative(
  createdAt: string | null | undefined,
  statusKey: VacancyStatusKey
): string {
  if (statusKey === "draft") return "Borrador · Sin publicar";
  if (!createdAt) return "Publicada recientemente";

  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return "Publicada recientemente";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfCreated = new Date(
    created.getFullYear(),
    created.getMonth(),
    created.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfCreated.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays <= 0) return "Publicada hoy";
  if (diffDays === 1) return "Publicada ayer";
  if (diffDays < 30) return `Publicada hace ${diffDays} días`;

  const formatted = new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
  }).format(created);
  return `Publicada el ${formatted}`;
}

function formatSalaryRange(min: number | null, max: number | null): string {
  const fmt = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  });
  if (min != null && max != null) {
    return `${fmt.format(min)}–${fmt.format(max)} MXN`;
  }
  if (min != null) return `Desde ${fmt.format(min)} MXN`;
  if (max != null) return `Hasta ${fmt.format(max)} MXN`;
  return "Sueldo a convenir";
}

interface VacancyDetailViewProps {
  initialDetail: VacancyDetailData | null;
}

export function VacancyDetailView({ initialDetail }: VacancyDetailViewProps) {
  const router = useRouter();

  const [vacancy, setVacancy] = React.useState<VacancyDetailRecord | null>(
    initialDetail?.vacancy ?? null
  );
  const companyName = initialDetail?.companyName ?? "Empresa";
  const companyLocation = initialDetail?.companyLocation ?? "";
  const applicantsCount = initialDetail?.applicantsCount ?? 0;

  const [isUpdating, setIsUpdating] = React.useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false);
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = React.useState(false);
  const [isActionsSheetOpen, setIsActionsSheetOpen] = React.useState(false);
  const [isRequirementsSheetOpen, setIsRequirementsSheetOpen] =
    React.useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] =
    React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const { toggleVacancyStatus, deleteVacancy } = useVacancyManager();

  React.useEffect(() => {
    const handleOpenActions = () => setIsActionsSheetOpen(true);
    window.addEventListener(
      "open-vacancy-detail-actions-menu",
      handleOpenActions
    );
    return () => {
      window.removeEventListener(
        "open-vacancy-detail-actions-menu",
        handleOpenActions
      );
    };
  }, []);

  const handleShare = async () => {
    if (!vacancy) return;
    const url = `${window.location.origin}/dashboard/candidate/vacancies/${vacancy.id}`;
    setIsActionsSheetOpen(false);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: vacancy.title,
          text: `${vacancy.title} en ${companyName}`,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Enlace copiado al portapapeles");
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Enlace copiado al portapapeles");
      } catch {
        toast.error("No se pudo compartir el enlace");
      }
    }
  };

  const handleToggleActive = async (
    nextActive: boolean,
    nextStatus: "Activa" | "Pausada" | "Cerrada"
  ) => {
    if (!vacancy) return;
    setIsUpdating(true);
    try {
      const success = await toggleVacancyStatus(
        vacancy.id,
        nextActive,
        nextStatus
      );
      if (success) {
        setVacancy((prev) =>
          prev
            ? {
                ...prev,
                is_active: nextActive,
                status: nextStatus,
              }
            : null
        );
        toast.success(
          nextActive
            ? "Vacante reactivada con éxito"
            : nextStatus === "Cerrada"
            ? "Vacante marcada como cerrada"
            : "Vacante pausada temporalmente"
        );
      }
    } catch (err: unknown) {
      toast.error("Error al actualizar la vacante", {
        description: err instanceof Error ? err.message : "Error inesperado",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDuplicate = async () => {
    if (!vacancy) return;
    setIsUpdating(true);
    try {
      const res = await cloneVacancyAction(vacancy.id);
      if (res.success) {
        toast.success("Vacante duplicada como borrador");
        router.push("/dashboard/company/vacancies");
      } else {
        toast.error("No se pudo duplicar la vacante");
      }
    } catch (err: unknown) {
      toast.error("Error al duplicar", {
        description: err instanceof Error ? err.message : "Error inesperado",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteVacancy = async () => {
    if (!vacancy) return;
    setDeleting(true);
    try {
      const success = await deleteVacancy(vacancy.id);
      if (success) {
        toast.success("Vacante eliminada", {
          description: `Se eliminó la oferta "${vacancy.title}".`,
        });
        router.push("/dashboard/company/vacancies");
      }
    } catch (err: unknown) {
      toast.error("Error al eliminar la vacante", {
        description: err instanceof Error ? err.message : "Error inesperado",
      });
    } finally {
      setDeleting(false);
      setIsDeleteOpen(false);
    }
  };

  if (!vacancy) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center flex flex-col items-center gap-4">
        <h2 className="text-[20px] font-semibold text-foreground">
          Vacante no encontrada
        </h2>
        <p className="text-[14px] text-muted-foreground">
          La vacante que intentas visualizar no existe o fue eliminada.
        </p>
        <Button
          nativeButton={false}
          render={<Link href="/dashboard/company/vacancies" />}
          className="h-[44px] px-4 rounded-[8px] bg-primary text-primary-foreground text-[14px] font-medium"
        >
          Volver a Vacantes
        </Button>
      </div>
    );
  }

  const statusKey = resolveStatusKey(vacancy);
  const statusBadge = STATUS_BADGE_MAP[statusKey];
  const shiftShort = (vacancy.shift_schedule || "")
    .replace(/\s*\([^)]*\)/g, "")
    .trim();
  const displayLocation = vacancy.location || companyLocation || "Por definir";
  const cityShort = displayLocation.split(",")[0]?.trim() || displayLocation;
  const displayZone = [vacancy.zone, displayLocation].filter(Boolean).join(", ");
  const formattedDescription = formatDescriptionText(vacancy.description);
  const shouldShowExpand =
    formattedDescription.length > 220 ||
    formattedDescription.split("\n").length > 5;
  const publishedLabel = formatPublishedRelative(vacancy.created_at, statusKey);
  const positionsCount = vacancy.positions_available || 1;
  const positionsLabel =
    positionsCount === 1 ? "1 plaza" : `${positionsCount} plazas`;
  const frequencyShort =
    FREQUENCY_SHORT_LABELS[vacancy.payment_frequency || "mensual"] || "mensual";

  const benefitsList = Array.isArray(vacancy.benefits)
    ? vacancy.benefits.map((b) =>
        b.startsWith("Prestaciones de Ley") ? "Prestaciones de ley" : b
      )
    : [];
  const skillsList = Array.isArray(vacancy.skills) ? vacancy.skills : [];
  const experienceText = vacancy.experience_required || "Sin experiencia previa";
  const requirementsSummary = [
    experienceText,
    benefitsList.length > 0
      ? `${benefitsList.length} ${benefitsList.length === 1 ? "prestación" : "prestaciones"}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="w-full font-sans">
      {/* ==================== VISTA MÓVIL ==================== */}
      <div className="md:hidden flex flex-col gap-4 pb-24">
        {/* Encabezado compacto: título + estado y ciudad */}
        <header className="flex flex-col gap-2">
          <h1 className="text-[22px] font-semibold leading-[28px] tracking-[-0.015em] text-foreground">
            {vacancy.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-semibold",
                statusBadge.className
              )}
            >
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", statusBadge.dotClassName)}
              />
              {statusBadge.label}
            </span>
            {cityShort && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{cityShort}</span>
              </>
            )}
          </div>
        </header>

        {/* Tarjeta principal de postulaciones */}
        <Link
          href={`/dashboard/company/applications?vacancy_id=${vacancy.id}`}
          className="rounded-2xl border border-border bg-card px-4 py-3.5 min-h-[68px] flex items-center justify-between gap-3 active:bg-muted transition-colors"
        >
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-base font-semibold leading-6 text-foreground tabular-nums">
              {applicantsCount}{" "}
              {applicantsCount === 1 ? "postulación" : "postulaciones"}
            </span>
            <span className="text-xs leading-4 text-muted-foreground">
              {publishedLabel}
            </span>
          </div>
          <ChevronRight
            aria-hidden="true"
            className="size-5 text-muted-foreground shrink-0"
          />
        </Link>

        {/* Sueldo destacado + chips compactos */}
        <section className="flex flex-col gap-2.5 pt-1">
          <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
            <span className="text-[22px] font-semibold leading-[28px] text-foreground tabular-nums">
              {formatSalaryRange(vacancy.salary_min, vacancy.salary_max)}
            </span>
            {vacancy.salary_min != null || vacancy.salary_max != null ? (
              <span className="text-sm text-muted-foreground">
                {frequencyShort}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {vacancy.employment_type && (
              <span className="inline-flex items-center h-7 px-2.5 rounded-full bg-muted text-foreground text-xs font-medium">
                {vacancy.employment_type}
              </span>
            )}
            {shiftShort && (
              <span className="inline-flex items-center h-7 px-2.5 rounded-full bg-muted text-foreground text-xs font-medium">
                {shiftShort}
              </span>
            )}
            <span className="inline-flex items-center h-7 px-2.5 rounded-full bg-muted text-foreground text-xs font-medium">
              {positionsLabel}
            </span>
            {vacancy.zone && vacancy.zone !== cityShort && (
              <span className="inline-flex items-center h-7 px-2.5 rounded-full bg-muted text-foreground text-xs font-medium">
                {vacancy.zone}
              </span>
            )}
          </div>
        </section>

        {/* Sobre el puesto con saltos de línea y Ver más */}
        <section className="flex flex-col gap-1.5 pt-1">
          <h2 className="text-sm font-semibold leading-5 text-foreground">
            Sobre el puesto
          </h2>
          <p
            className={cn(
              "text-sm leading-relaxed text-muted-foreground whitespace-pre-line",
              !isDescriptionExpanded && "line-clamp-5"
            )}
          >
            {formattedDescription || "Sin descripción registrada."}
          </p>
          {shouldShowExpand && (
            <button
              type="button"
              onClick={() => setIsDescriptionExpanded((prev) => !prev)}
              className="self-start min-h-[44px] -mt-1 px-0.5 text-sm font-semibold text-primary active:opacity-70 cursor-pointer"
            >
              {isDescriptionExpanded ? "Ver menos" : "Ver más"}
            </button>
          )}
        </section>

        {/* Fila tocable: Requisitos y prestaciones */}
        <button
          type="button"
          onClick={() => setIsRequirementsSheetOpen(true)}
          className="w-full rounded-2xl border border-border bg-card px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
        >
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-sm font-semibold leading-5 text-foreground">
              Requisitos y prestaciones
            </span>
            <span className="text-xs leading-4 text-muted-foreground truncate">
              {requirementsSummary}
            </span>
          </div>
          <ChevronRight
            aria-hidden="true"
            className="size-5 text-muted-foreground shrink-0"
          />
        </button>

        {/* Botón principal fijo abajo (sin barra inferior) */}
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur-md px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))]">
          {statusKey === "paused" ? (
            <Button
              type="button"
              disabled={isUpdating}
              onClick={() => handleToggleActive(true, "Activa")}
              className="w-full h-12 rounded-xl bg-primary text-primary-foreground text-[15px] font-semibold hover:bg-primary/90 cursor-pointer"
            >
              {isUpdating ? "Reanudando..." : "Reanudar vacante"}
            </Button>
          ) : statusKey === "draft" ? (
            <Button
              nativeButton={false}
              render={
                <Link href={`/dashboard/company/vacancies/${vacancy.id}/edit`} />
              }
              className="w-full h-12 rounded-xl bg-primary text-primary-foreground text-[15px] font-semibold hover:bg-primary/90 cursor-pointer"
            >
              Continuar editando
            </Button>
          ) : (
            <Button
              nativeButton={false}
              render={
                <Link
                  href={`/dashboard/company/applications?vacancy_id=${vacancy.id}`}
                />
              }
              className="w-full h-12 rounded-xl bg-primary text-primary-foreground text-[15px] font-semibold hover:bg-primary/90 cursor-pointer"
            >
              Ver postulaciones
            </Button>
          )}
        </div>
      </div>

      {/* Sheet móvil: Requisitos y prestaciones */}
      <Sheet
        open={isRequirementsSheetOpen}
        onOpenChange={setIsRequirementsSheetOpen}
      >
        <SheetContent
          side="bottom"
          className="md:hidden rounded-t-3xl max-h-[82dvh] overflow-y-auto px-5 pb-[calc(24px+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="text-left px-0 pb-3">
            <SheetTitle className="text-lg font-semibold text-foreground">
              Requisitos y prestaciones
            </SheetTitle>
          </SheetHeader>

          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-muted/40 p-3.5">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">
                  Experiencia requerida
                </span>
                <span className="text-sm font-medium text-foreground">
                  {experienceText}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">
                  Escolaridad
                </span>
                <span className="text-sm font-medium text-foreground">
                  {vacancy.education_level || "Indistinto"}
                </span>
              </div>
            </div>

            {skillsList.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Habilidades
                </span>
                <div className="flex flex-wrap gap-2">
                  {skillsList.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center h-8 px-3 rounded-full bg-muted text-foreground text-xs font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Prestaciones
              </span>
              {benefitsList.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {benefitsList.map((benefit) => (
                    <span
                      key={benefit}
                      className="inline-flex items-center min-h-8 px-3 py-1 rounded-full bg-muted text-foreground text-xs font-medium"
                    >
                      {benefit}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">
                  Prestaciones de ley / a convenir.
                </span>
              )}
            </div>

            <div className="border-t border-border pt-4 flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Contacto y zona
              </span>
              <div className="flex flex-col gap-1 text-sm text-foreground">
                <span>
                  {CONTACT_CHANNEL_LABELS[
                    vacancy.preferred_contact_method || "both"
                  ] || "WhatsApp y K'anPro"}
                  {vacancy.contact_phone ? ` · ${vacancy.contact_phone}` : ""}
                </span>
                <span className="text-xs text-muted-foreground">
                  {displayZone}
                </span>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Sheet móvil: Menú ⋯ */}
      <Sheet open={isActionsSheetOpen} onOpenChange={setIsActionsSheetOpen}>
        <SheetContent
          side="bottom"
          className="md:hidden rounded-t-3xl px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
        >
          <SheetHeader className="text-left px-1 pb-2">
            <SheetTitle className="text-base font-semibold text-foreground">
              Acciones de la vacante
            </SheetTitle>
          </SheetHeader>

          <div className="flex flex-col divide-y divide-border/60">
            <Link
              href={`/dashboard/company/vacancies/${vacancy.id}/edit`}
              onClick={() => setIsActionsSheetOpen(false)}
              className="min-h-[52px] px-2 flex items-center gap-3 text-sm font-medium text-foreground active:bg-muted rounded-xl"
            >
              <Pencil aria-hidden="true" className="size-5 text-muted-foreground" />
              <span>Editar vacante</span>
            </Link>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[52px] px-2 flex items-center gap-3 text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer text-left"
            >
              <Share2 aria-hidden="true" className="size-5 text-muted-foreground" />
              <span>Compartir</span>
            </button>

            {statusKey === "active" && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  setIsActionsSheetOpen(false);
                  void handleToggleActive(false, "Pausada");
                }}
                className="min-h-[52px] px-2 flex items-center gap-3 text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer text-left disabled:opacity-50"
              >
                <PauseCircle
                  aria-hidden="true"
                  className="size-5 text-muted-foreground"
                />
                <span>Pausar vacante</span>
              </button>
            )}

            {statusKey === "paused" && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  setIsActionsSheetOpen(false);
                  void handleToggleActive(true, "Activa");
                }}
                className="min-h-[52px] px-2 flex items-center gap-3 text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer text-left disabled:opacity-50"
              >
                <PlayCircle
                  aria-hidden="true"
                  className="size-5 text-muted-foreground"
                />
                <span>Reanudar vacante</span>
              </button>
            )}

            <button
              type="button"
              disabled={isUpdating}
              onClick={() => {
                setIsActionsSheetOpen(false);
                void handleDuplicate();
              }}
              className="min-h-[52px] px-2 flex items-center gap-3 text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer text-left disabled:opacity-50"
            >
              <Copy aria-hidden="true" className="size-5 text-muted-foreground" />
              <span>Duplicar como borrador</span>
            </button>

            {(statusKey === "active" || statusKey === "paused") && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  setIsActionsSheetOpen(false);
                  setIsCloseConfirmOpen(true);
                }}
                className="min-h-[52px] px-2 flex items-center gap-3 text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer text-left disabled:opacity-50"
              >
                <XCircle
                  aria-hidden="true"
                  className="size-5 text-muted-foreground"
                />
                <span>Cerrar vacante</span>
              </button>
            )}

            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setIsActionsSheetOpen(false);
                setIsDeleteOpen(true);
              }}
              className="min-h-[52px] px-2 flex items-center gap-3 text-sm font-medium text-destructive active:bg-muted rounded-xl cursor-pointer text-left disabled:opacity-50"
            >
              <Trash2 aria-hidden="true" className="size-5 text-destructive" />
              <span>Eliminar vacante</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ==================== VISTA ESCRITORIO ==================== */}
      <div className="hidden md:flex w-full flex-col gap-[20px] pb-12">
      {/* 1. Back Link */}
      <div>
        <Link
          href="/dashboard/company/vacancies"
          className="inline-flex items-center gap-[6px] text-[14px] font-medium text-link hover:underline"
        >
          <ArrowLeft className="size-[16px]" />
          <span>Volver a Vacantes</span>
        </Link>
      </div>

      {/* 2. Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[32px] font-semibold leading-[40px] tracking-[-0.02em] text-foreground">
            {vacancy.title}
          </h1>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            {companyName}
            {displayLocation ? ` · ${displayLocation}` : ""}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center justify-center h-[28px] px-[12px] rounded-[8px] text-[13px] font-medium leading-[18px] shrink-0",
            statusBadge.className
          )}
        >
          {statusBadge.label}
        </span>
      </div>

      {/* 3. Estado de publicación Banner */}
      <div className="bg-muted border border-border rounded-[12px] p-[20px] flex flex-col gap-[12px]">
        <div className="flex flex-col gap-[4px]">
          <span className="text-[15px] font-semibold leading-[20px] text-foreground">
            Estado de publicación
          </span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {statusKey === "active"
              ? "Visible para candidatos. Está recibiendo postulaciones."
              : statusKey === "paused"
              ? "El anuncio está oculto temporalmente. Puedes reactivarlo cuando quieras."
              : statusKey === "draft"
              ? "Esta vacante está guardada como borrador y aún no es visible."
              : "El proceso de selección terminó. Consulta las postulaciones recibidas desde esta vacante."}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-[8px]">
          {statusKey === "active" && (
            <>
              <Button
                nativeButton={false}
                render={
                  <Link
                    href={`/dashboard/company/applications?vacancy_id=${vacancy.id}`}
                  />
                }
                className="h-[40px] px-[16px] rounded-[8px] bg-primary text-primary-foreground text-[14px] font-medium hover:bg-primary/90 cursor-pointer"
              >
                Ver postulaciones
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isUpdating}
                onClick={() => handleToggleActive(false, "Pausada")}
                className="h-[40px] px-[16px] rounded-[8px] border-control-border bg-card text-foreground text-[14px] font-medium hover:bg-muted/60 cursor-pointer"
              >
                Pausar vacante
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isUpdating}
                onClick={() => setIsCloseConfirmOpen(true)}
                className="h-[40px] px-[16px] rounded-[8px] border-control-border bg-card text-foreground text-[14px] font-medium hover:bg-muted/60 cursor-pointer"
              >
                Cerrar vacante
              </Button>
            </>
          )}

          {statusKey === "paused" && (
            <>
              <Button
                type="button"
                disabled={isUpdating}
                onClick={() => handleToggleActive(true, "Activa")}
                className="h-[40px] px-[16px] rounded-[8px] bg-primary text-primary-foreground text-[14px] font-medium hover:bg-primary/90 cursor-pointer"
              >
                Reactivar vacante
              </Button>
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <Link
                    href={`/dashboard/company/applications?vacancy_id=${vacancy.id}`}
                  />
                }
                className="h-[40px] px-[16px] rounded-[8px] border-control-border bg-card text-foreground text-[14px] font-medium hover:bg-muted/60 cursor-pointer"
              >
                Ver postulaciones
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isUpdating}
                onClick={() => setIsCloseConfirmOpen(true)}
                className="h-[40px] px-[16px] rounded-[8px] border-control-border bg-card text-foreground text-[14px] font-medium hover:bg-muted/60 cursor-pointer"
              >
                Cerrar vacante
              </Button>
            </>
          )}

          {(statusKey === "closed" || statusKey === "draft") && (
            <>
              <Button
                nativeButton={false}
                render={
                  <Link
                    href={`/dashboard/company/applications?vacancy_id=${vacancy.id}`}
                  />
                }
                className="h-[40px] px-[16px] rounded-[8px] bg-primary text-primary-foreground text-[14px] font-medium hover:bg-primary/90 cursor-pointer"
              >
                Ver postulaciones
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isUpdating}
                onClick={handleDuplicate}
                className="h-[40px] px-[16px] rounded-[8px] border-control-border bg-card text-foreground text-[14px] font-medium hover:bg-muted/60 cursor-pointer"
              >
                Duplicar vacante
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={deleting}
                onClick={() => setIsDeleteOpen(true)}
                className="h-[40px] px-[16px] rounded-[8px] border-control-border bg-card text-foreground text-[14px] font-medium hover:bg-muted/60 cursor-pointer"
              >
                Eliminar vacante
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 4. Two-Column Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-[20px] items-start">
        {/* Left Column */}
        <div className="flex flex-col gap-[16px]">
          {/* Sobre el puesto */}
          <section className="bg-card border border-border rounded-[16px] p-[20px] flex flex-col gap-[16px]">
            <h2 className="text-[18px] font-semibold leading-[24px] text-foreground">
              Sobre el puesto
            </h2>
            <p className="text-[14px] leading-[22px] text-foreground whitespace-pre-line">
              {formattedDescription || "Sin descripción registrada."}
            </p>
            <div className="h-px w-full bg-border" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-[12px]">
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  Categoría
                </span>
                <span className="text-[14px] font-medium text-foreground">
                  {vacancy.category || "General"}
                </span>
              </div>
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  Jornada y turno
                </span>
                <span className="text-[14px] font-medium text-foreground">
                  {vacancy.employment_type || "Tiempo completo"}
                  {shiftShort ? ` · ${shiftShort}` : ""}
                </span>
              </div>
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  Plazas
                </span>
                <span className="text-[14px] font-medium text-foreground">
                  {vacancy.positions_available || 1} disponibles
                </span>
              </div>
            </div>
          </section>

          {/* Requisitos del puesto */}
          <section className="bg-card border border-border rounded-[16px] p-[20px] flex flex-col gap-[16px]">
            <h2 className="text-[18px] font-semibold leading-[24px] text-foreground">
              Requisitos del puesto
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  Experiencia
                </span>
                <span className="text-[14px] font-medium text-foreground">
                  {vacancy.experience_required || "Sin experiencia previa"}
                </span>
              </div>
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  Escolaridad
                </span>
                <span className="text-[14px] font-medium text-foreground">
                  {vacancy.education_level || "Indistinto"}
                </span>
              </div>
            </div>

            {skillsList.length > 0 && (
              <div className="flex flex-col gap-[8px]">
                <span className="text-[12px] text-muted-foreground">
                  Habilidades
                </span>
                <div className="flex flex-wrap gap-[8px]">
                  {skillsList.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center h-[30px] px-[10px] rounded-[8px] bg-muted text-foreground text-[13px] font-normal"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Prestaciones */}
          <section className="bg-card border border-border rounded-[16px] p-[20px] flex flex-col gap-[12px]">
            <h2 className="text-[18px] font-semibold leading-[24px] text-foreground">
              Prestaciones
            </h2>
            {benefitsList.length > 0 ? (
              <div className="flex flex-wrap gap-[8px]">
                {benefitsList.map((benefit) => (
                  <span
                    key={benefit}
                    className="inline-flex items-center h-[30px] px-[10px] rounded-[8px] bg-muted text-foreground text-[13px] font-normal"
                  >
                    {benefit}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-[14px] text-muted-foreground">
                Prestaciones de ley / a convenir.
              </span>
            )}
          </section>
        </div>

        {/* Right Column */}
        <aside className="flex flex-col gap-[16px]">
          {/* Sueldo y ubicación */}
          <section className="bg-card border border-border rounded-[16px] p-[20px] flex flex-col gap-[12px]">
            <h3 className="text-[16px] font-semibold leading-[22px] text-foreground">
              Sueldo y ubicación
            </h3>
            <div className="flex flex-col gap-[2px]">
              <span className="text-[24px] font-semibold leading-[32px] text-foreground tabular-nums">
                {formatSalaryRange(vacancy.salary_min, vacancy.salary_max)}
              </span>
              <span className="text-[13px] text-muted-foreground">
                {FREQUENCY_LABELS[vacancy.payment_frequency || "mensual"] ||
                  "Por mes"}
              </span>
            </div>
            <div className="h-px w-full bg-border" />
            <div className="flex flex-col gap-[2px]">
              <span className="text-[12px] text-muted-foreground">
                Zona de trabajo
              </span>
              <span className="text-[14px] font-medium text-foreground">
                {displayZone}
              </span>
            </div>
          </section>

          {/* Postulaciones y contacto */}
          <section className="bg-card border border-border rounded-[16px] p-[20px] flex flex-col gap-[12px]">
            <h3 className="text-[16px] font-semibold leading-[22px] text-foreground">
              Postulaciones y contacto
            </h3>
            <span className="text-[24px] font-semibold leading-[32px] text-foreground tabular-nums">
              {applicantsCount} recibidas
            </span>
            <div className="h-px w-full bg-border" />
            <div className="flex flex-col gap-[10px]">
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  Canales de postulación
                </span>
                <span className="text-[14px] font-medium text-foreground">
                  {CONTACT_CHANNEL_LABELS[
                    vacancy.preferred_contact_method || "both"
                  ] || "WhatsApp y bandeja Kanpro"}
                </span>
              </div>
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  WhatsApp de contacto
                </span>
                <span className="text-[14px] font-medium text-foreground">
                  {vacancy.contact_phone || "—"}
                </span>
              </div>
              <div className="flex flex-col gap-[2px]">
                <span className="text-[12px] text-muted-foreground">
                  Correo de contacto
                </span>
                <span className="text-[14px] font-medium text-foreground break-all">
                  {vacancy.contact_email || "—"}
                </span>
              </div>
            </div>
          </section>
        </aside>
      </div>
      </div>

      {/* Close Confirmation Dialog */}
      <AlertDialog
        open={isCloseConfirmOpen}
        onOpenChange={setIsCloseConfirmOpen}
      >
        <AlertDialogContent className="rounded-[16px] bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-foreground">
              ¿Cerrar esta vacante?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[14px] text-muted-foreground leading-relaxed">
              La vacante &quot;{vacancy.title}&quot; dejará de mostrarse a los
              candidatos y no recibirá nuevas postulaciones. Podrás consultar
              las postulaciones existentes cuando lo necesites.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-[8px] text-[14px] font-medium border-control-border">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isUpdating}
              onClick={() => {
                setIsCloseConfirmOpen(false);
                void handleToggleActive(false, "Cerrada");
              }}
              className="rounded-[8px] text-[14px] font-medium bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {isUpdating ? "Cerrando..." : "Cerrar vacante"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent className="rounded-[16px] bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-foreground flex items-center gap-2">
              <AlertTriangle className="size-5 text-destructive" />
              <span>¿Eliminar vacante?</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[14px] text-muted-foreground leading-relaxed">
              Esta acción eliminará la oferta &quot;{vacancy.title}&quot; de
              forma permanente. Los candidatos ya no podrán verla ni postularse.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-[8px] text-[14px] font-medium border-control-border">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteVacancy}
              disabled={deleting}
              className="rounded-[8px] text-[14px] font-medium bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              {deleting ? "Eliminando..." : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
