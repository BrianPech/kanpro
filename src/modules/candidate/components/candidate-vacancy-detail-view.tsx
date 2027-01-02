"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Bookmark02Icon,
  Briefcase01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  File01Icon,
  Loading03Icon,
  Location01Icon,
  SentIcon,
  Share08Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ChevronRight } from "@/components/ui/icons";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { cleanCityName, formatPaymentFrequencyLabel } from "@/lib/formatters";
import { applyToVacancyAction } from "@/modules/candidate/actions/applications";
import { toggleSavedVacancyAction } from "@/modules/candidate/actions/saved-vacancies";
import { CompanyPublicProfile } from "@/modules/company/components/company-public-profile";
import { ReportButton } from "@/components/shared/report-button";
import { buildWhatsAppUrl } from "@/hooks/use-connection";

export interface CompanyDetails {
  id?: string;
  company_name?: string | null;
  logo_url?: string | null;
  location?: string | null;
  industry?: string | null;
  description?: string | null;
  contact_phone?: string | null;
  website_url?: string | null;
  verification_status?: string | null;
}

export interface VacancyDetailData {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  zone?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  payment_frequency?: string | null;
  contact_phone?: string | null;
  preferred_contact_method?: string | null;
  currency?: string | null;
  employment_type?: string | null;
  modality?: string | null;
  category?: string | null;
  skills?: string[] | null;
  benefits?: string[] | null;
  requirements?: string | null;
  experience_required?: string | null;
  education_level?: string | null;
  status?: string | null;
  is_featured?: boolean;
  is_promoted?: boolean;
  is_active?: boolean | null;
  created_at?: string | null;
  company_id: string;
}

export interface CandidateReviewProfile {
  fullName: string | null;
  email: string | null;
  whatsappNumber: string | null;
  headline: string | null;
  bio: string | null;
}

export interface CandidateVacancyDetailViewProps {
  vacancy: VacancyDetailData;
  company: CompanyDetails | null;
  similarVacancies?: VacancyDetailData[];
  initialIsSaved?: boolean;
  initialApplication?: { id: string; status: string } | null;
  candidateLocation?: string | null;
  candidateProfile?: CandidateReviewProfile | null;
}

type FlowStep = "detail" | "review" | "sent";

function getCompanyInitials(companyName: string): string {
  const words = companyName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "KP";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function capitalizeLabel(value?: string | null): string {
  const trimmed = (value || "").trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/** Convierte HTML/texto en texto plano seguro (sin XSS) respetando encabezados, listas y saltos de línea. */
function stripHtmlToSafeText(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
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

function parseVacancyContent(vacancy: VacancyDetailData): {
  aboutText: string;
  requirementItems: string[];
} {
  const cleanDesc = stripHtmlToSafeText(vacancy.description);
  const cleanReq = stripHtmlToSafeText(vacancy.requirements);
  const isDuplicated =
    cleanReq.length > 0 &&
    cleanDesc.length > 0 &&
    cleanReq.replace(/\s+/g, " ") === cleanDesc.replace(/\s+/g, " ");

  let aboutText = cleanDesc;
  let requirementItems: string[] = [];

  if (cleanReq && !isDuplicated) {
    requirementItems = cleanReq
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
      .filter((line) => line.length > 0 && !/^requisitos:?\s*$/i.test(line));
  } else if (cleanDesc) {
    // Separa bloque "Requisitos:" embebido en descripciones legadas para no duplicar contenido
    const reqHeadingMatch = cleanDesc.match(/(?:^|\n)requisitos\s*:?\s*\n/i);
    if (reqHeadingMatch && reqHeadingMatch.index !== undefined) {
      aboutText = cleanDesc
        .slice(0, reqHeadingMatch.index)
        .replace(/^responsabilidades(?:\s+del\s+puesto)?\s*:?\s*\n+/i, "")
        .trim();
      const reqPart = cleanDesc
        .slice(reqHeadingMatch.index + reqHeadingMatch[0].length)
        .trim();
      requirementItems = reqPart
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
        .filter(Boolean);
    } else {
      aboutText = cleanDesc
        .replace(/^responsabilidades(?:\s+del\s+puesto)?\s*:?\s*\n+/i, "")
        .trim();
    }
  }

  // Si aún no hay requisitos explícitos, derivar de experiencia/estudios estructurados
  if (requirementItems.length === 0) {
    if (vacancy.experience_required?.trim()) {
      requirementItems.push(`Experiencia: ${vacancy.experience_required.trim()}`);
    }
    if (
      vacancy.education_level?.trim() &&
      vacancy.education_level !== "Indistinto"
    ) {
      requirementItems.push(`Escolaridad: ${vacancy.education_level.trim()}`);
    }
  }

  return { aboutText, requirementItems };
}

function shortEmploymentChip(raw?: string | null): string {
  const lower = (raw || "").toLowerCase();
  if (lower.includes("completo")) return "Completo";
  if (lower.includes("medio")) return "Medio tiempo";
  if (lower.includes("hora")) return "Por horas";
  return raw?.trim() || "Completo";
}

function formatSalaryInline(
  salaryMin?: number | null,
  salaryMax?: number | null,
  frequency?: string | null
): string {
  const min = Number(salaryMin);
  const max = Number(salaryMax);
  const freq = (frequency || "mensual").toLowerCase().trim();
  const freqLabel =
    freq === "semanal"
      ? "semanal"
      : freq === "quincenal"
        ? "quincenal"
        : "mensual";

  if (min > 0 && max > 0) {
    return `$${min.toLocaleString("es-MX")}–$${max.toLocaleString("es-MX")} ${freqLabel}`;
  }
  if (min > 0) return `Desde $${min.toLocaleString("es-MX")} ${freqLabel}`;
  if (max > 0) return `Hasta $${max.toLocaleString("es-MX")} ${freqLabel}`;
  return "Sueldo a convenir";
}

function parseBulletLines(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item) => item.trim()).filter(Boolean);
  }
  const trimmed = stripHtmlToSafeText(raw);
  if (!trimmed) return [];
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);
}

function VacancySummaryCard({
  initials,
  companyName,
  title,
  locationModality,
}: {
  initials: string;
  companyName: string;
  title: string;
  locationModality: string;
}) {
  return (
    <div className="flex min-h-[112px] w-full items-start gap-4 rounded-[16px] border border-border bg-background p-4">
      <div
        aria-hidden="true"
        className="flex size-[40px] shrink-0 items-center justify-center rounded-[8px] bg-muted"
      >
        <span className="text-[12px] font-medium leading-[17px] text-primary">
          {initials}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 break-words">
        <p className="text-[14px] font-normal leading-[19px] text-foreground">
          {companyName}
        </p>
        <p className="text-[18px] font-semibold leading-[24px] text-foreground">
          {title}
        </p>
        <p className="pt-1 text-[12px] font-medium leading-[17px] text-muted-foreground">
          {locationModality}
        </p>
      </div>
    </div>
  );
}

export function CandidateVacancyDetailView({
  vacancy,
  company,
  initialIsSaved = false,
  initialApplication = null,
  candidateProfile = null,
}: CandidateVacancyDetailViewProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<FlowStep>("detail");
  const [isSaved, setIsSaved] = React.useState(initialIsSaved);
  const [application, setApplication] = React.useState<{
    id: string;
    status: string;
  } | null>(initialApplication);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isDataHelpOpen, setIsDataHelpOpen] = React.useState(false);
  const [isCompanyProfileOpen, setIsCompanyProfileOpen] = React.useState(false);
  const [isAboutExpanded, setIsAboutExpanded] = React.useState(false);
  const [, startSaveTransition] = React.useTransition();

  const companyName = company?.company_name?.trim() || "Empresa";
  const initials = getCompanyInitials(companyName);
  const cleanCity = cleanCityName(vacancy.location || "");
  const displayLocation =
    vacancy.zone && cleanCity
      ? `${vacancy.zone}, ${cleanCity}`
      : vacancy.location || vacancy.zone || "Ubicación por confirmar";
  const modalityLabel = capitalizeLabel(vacancy.modality) || "Presencial";
  const employmentChip = shortEmploymentChip(vacancy.employment_type);
  const locationModalityLabel = `${displayLocation} · ${modalityLabel}`;
  const formattedSalaryInline = formatSalaryInline(
    vacancy.salary_min,
    vacancy.salary_max,
    vacancy.payment_frequency
  );
  const { aboutText, requirementItems } = React.useMemo(
    () => parseVacancyContent(vacancy),
    [vacancy]
  );
  const shouldClampAbout =
    aboutText.length > 220 || aboutText.split("\n").length > 5;
  const benefitLines = React.useMemo(
    () =>
      parseBulletLines(vacancy.benefits).map((b) =>
        b.startsWith("Prestaciones de Ley") ? "Prestaciones de ley" : b
      ),
    [vacancy.benefits]
  );
  const rawStatus = (vacancy.status || "").toLowerCase();
  const inactiveStatusLabel =
    rawStatus.includes("pausad")
      ? "Vacante pausada"
      : vacancy.is_active === false || rawStatus.includes("cerrad")
        ? "Vacante cerrada"
        : null;

  const runToggleSave = (nextExpectedSaved: boolean) => {
    setIsSaved(nextExpectedSaved);
    startSaveTransition(async () => {
      const result = await toggleSavedVacancyAction({ vacancyId: vacancy.id });
      if (!result.success) {
        setIsSaved(!nextExpectedSaved);
        toast.error("No se pudo actualizar", { description: result.error });
        return;
      }

      const savedNow = result.data.saved;
      setIsSaved(savedNow);
      toast.success(
        savedNow ? "Vacante guardada" : "Vacante quitada de guardados",
        {
          action: {
            label: "Deshacer",
            onClick: () => runToggleSave(!savedNow),
          },
        }
      );
    });
  };

  const handleShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${vacancy.title} · ${companyName}`,
          url: shareUrl,
        });
      } catch {
        // User cancelled native share sheet; stay on detail
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Enlace copiado al portapapeles");
    } catch {
      toast.error("No se pudo compartir el enlace");
    }
  };

  const handleSubmitApplication = async () => {
    if (isSubmitting || application) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const result = await applyToVacancyAction({ vacancyId: vacancy.id });
      if (!result.success) {
        setSubmitError(
          result.error ||
            "No pudimos enviar tu postulación. Tus datos siguen aquí. Inténtalo de nuevo."
        );
        return;
      }
      setApplication({
        id: result.data.applicationId ?? vacancy.id,
        status: "Por revisar",
      });
      setStep("sent");
    } catch {
      setSubmitError(
        "No pudimos enviar tu postulación. Tus datos siguen aquí. Inténtalo de nuevo."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ==================== PANTALLA 4: POSTULACIÓN ENVIADA (Figma 241:1245) ==================== */
  if (step === "sent") {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-48px)] w-full max-w-[540px] flex-col justify-between pb-6 md:min-h-0">
        <div>
          <header className="flex items-center justify-end">
            <Link
              href="/dashboard/candidate"
              aria-label="Volver a Inicio"
              className="-mr-2 inline-flex size-[48px] items-center justify-center rounded-[8px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </header>

          <div className="mt-8 flex flex-col items-center text-center">
            <div
              aria-hidden="true"
              className="flex size-[96px] items-center justify-center rounded-full bg-muted text-primary"
            >
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={48}
                strokeWidth={1.75}
              />
            </div>

            <h1 className="mt-8 text-[28px] font-bold leading-[39px] text-foreground">
              ¡Postulación enviada!
            </h1>
            <p className="mt-4 max-w-[354px] text-[16px] font-normal leading-[22px] text-muted-foreground">
              Tu perfil está en el proceso de selección de {companyName}.
            </p>
          </div>

          <div className="mt-10 flex flex-col gap-6">
            <VacancySummaryCard
              initials={initials}
              companyName={companyName}
              title={vacancy.title}
              locationModality={locationModalityLabel}
            />

            <section
              aria-label="Estado inicial de la postulación"
              className="flex min-h-[104px] w-full items-start gap-4 rounded-[16px] border border-border bg-background p-4"
            >
              <HugeiconsIcon
                icon={File01Icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-muted-foreground"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-[16px] font-normal leading-[22px] text-primary">
                  Por revisar · Etapa 1 de 4
                </p>
                <div className="text-[14px] font-normal leading-[19px] text-muted-foreground">
                  <p>La empresa revisará tu información.</p>
                  <p>Sigue las novedades en Postulaciones.</p>
                </div>
              </div>
            </section>
          </div>
        </div>

        <div className="sticky bottom-0 mt-8 bg-background pt-4 pb-[env(safe-area-inset-bottom,0px)]">
          <Link
            href="/dashboard/candidate/applications"
            className="inline-flex min-h-[56px] w-full items-center justify-center gap-4 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HugeiconsIcon
              icon={File01Icon}
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Ver postulaciones</span>
          </Link>
        </div>
      </div>
    );
  }

  /* ==================== PANTALLAS 2 y 3: REVISA TU POSTULACIÓN / ENVIANDO (Figma 241:1211 y 242:1243) ==================== */
  if (step === "review") {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-48px)] w-full max-w-[540px] flex-col justify-between pb-6 md:min-h-0">
        <div>
          <header className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setStep("detail")}
                aria-label="Volver a la vacante"
                className="-ml-2 inline-flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
              <h1 className="truncate text-[20px] font-semibold leading-[28px] text-foreground">
                Revisa tu postulación
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setIsDataHelpOpen(true)}
              aria-label="Datos que compartes"
              className="-mr-2 inline-flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={AlertCircleIcon}
                size={24}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </header>

          {/* Sheet: Datos que compartes (Figma 365:5564) */}
          <Sheet open={isDataHelpOpen} onOpenChange={setIsDataHelpOpen}>
            <SheetContent
              side="bottom"
              showCloseButton={false}
              className="mx-auto flex w-full max-w-[460px] max-h-[calc(100dvh-64px)] flex-col gap-4 rounded-t-[24px] border-t border-border bg-background px-6 pt-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] shadow-xl"
            >
              <div className="flex h-[48px] items-center justify-between gap-2">
                <SheetTitle className="text-[20px] font-semibold leading-[28px] text-foreground">
                  Datos que compartes
                </SheetTitle>
                <SheetClose
                  render={
                    <button
                      type="button"
                      aria-label="Cerrar"
                      className="-mr-2 inline-flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  }
                >
                  <HugeiconsIcon
                    icon={Cancel01Icon}
                    size={24}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </SheetClose>
              </div>

              <div className="flex flex-col gap-4">
                <p className="text-[16px] leading-[22px] text-foreground">
                  La empresa recibirá tu perfil profesional y tus datos de
                  contacto para revisar esta postulación.
                </p>
                <p className="text-[14px] leading-[19px] text-muted-foreground">
                  Incluye el currículum que revisaste, tu nombre, correo y
                  teléfono de contacto.
                </p>
                <p className="text-[14px] leading-[19px] text-muted-foreground">
                  Puedes revisar esa información antes de enviar.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsDataHelpOpen(false)}
                className="mt-2 inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Entendido</span>
              </button>
            </SheetContent>
          </Sheet>

          <div className="mt-6 flex flex-col gap-6">
            <VacancySummaryCard
              initials={initials}
              companyName={companyName}
              title={vacancy.title}
              locationModality={locationModalityLabel}
            />

            {/* Card Mi currículum */}
            <section
              aria-label="Resumen de tu currículum"
              className="flex w-full flex-col gap-2 rounded-[16px] border border-border bg-background p-4"
            >
              <div className="flex items-center gap-4">
                <HugeiconsIcon
                  icon={File01Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground"
                />
                <h2 className="text-[16px] font-normal leading-[22px] text-foreground">
                  Mi currículum
                </h2>
              </div>
              <p className="text-[16px] font-normal leading-[22px] text-foreground">
                {candidateProfile?.headline?.trim() || "Perfil profesional"}
              </p>
              <p className="text-[14px] font-normal leading-[19px] text-muted-foreground">
                {candidateProfile?.bio?.trim() ||
                  "Tu perfil profesional se compartirá con la empresa para este proceso."}
              </p>
            </section>

            {/* Card Datos de contacto */}
            <section
              aria-label="Tus datos de contacto"
              className="flex w-full flex-col gap-2 rounded-[16px] border border-border bg-background p-4"
            >
              <h2 className="text-[16px] font-normal leading-[22px] text-foreground">
                Datos de contacto
              </h2>
              <p className="text-[14px] font-normal leading-[19px] text-foreground">
                {candidateProfile?.fullName?.trim() || "Candidato"}
              </p>
              {candidateProfile?.email && (
                <p className="break-all text-[14px] font-normal leading-[19px] text-muted-foreground">
                  {candidateProfile.email}
                </p>
              )}
              {candidateProfile?.whatsappNumber && (
                <p className="text-[14px] font-normal leading-[19px] text-muted-foreground">
                  {candidateProfile.whatsappNumber}
                </p>
              )}
            </section>

            <p className="text-[14px] font-normal leading-[19px] text-muted-foreground">
              Revisa que tu información esté actualizada antes de continuar.
            </p>

            <p className="text-[14px] font-normal leading-[19px] text-foreground">
              Al enviar, {companyName} podrá consultar tu perfil profesional y tus
              datos de contacto para este proceso.
            </p>

            {submitError && (
              <p
                role="alert"
                className="text-[14px] font-normal leading-[19px] text-destructive"
              >
                {submitError}
              </p>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 mt-8 bg-background pt-4 pb-[env(safe-area-inset-bottom,0px)]">
          <button
            type="button"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            onClick={handleSubmitApplication}
            className="inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-4 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isSubmitting ? (
              <>
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="animate-spin"
                />
                <span>Enviando…</span>
              </>
            ) : (
              <>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>
                  {submitError ? "Reintentar envío" : "Enviar postulación"}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  /* ==================== PANTALLA 1: DETALLE DE VACANTE ==================== */
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background md:static md:inset-auto md:z-auto md:mx-auto md:w-full md:max-w-[680px] md:pb-6">
      {/* Topbar fija: ‹ a la izquierda, 🔖 y ⤴ a la derecha (sin título "Vacante") */}
      <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 bg-background/95 backdrop-blur-md px-4 pt-[env(safe-area-inset-top,0px)] md:px-0 md:pt-0">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Regresar"
            className="-ml-2 inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={20}
              strokeWidth={1.85}
              aria-hidden="true"
            />
          </button>

          <div className="-mr-2 flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => runToggleSave(!isSaved)}
              aria-pressed={isSaved}
              aria-label={
                isSaved
                  ? `Quitar ${vacancy.title} de guardados`
                  : `Guardar vacante ${vacancy.title}`
              }
              className={cn(
                "inline-flex size-12 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSaved
                  ? "text-primary active:bg-muted"
                  : "text-foreground active:bg-muted"
              )}
            >
              <HugeiconsIcon
                icon={Bookmark02Icon}
                size={20}
                strokeWidth={1.85}
                aria-hidden="true"
                className={cn(isSaved && "fill-current")}
              />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={`Compartir vacante ${vacancy.title}`}
              className="inline-flex size-12 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={Share08Icon}
                size={20}
                strokeWidth={1.85}
                aria-hidden="true"
              />
            </button>
          </div>
        </header>

        {/* Contenido desplazable con ScrollArea de shadcn (solo muestra scrollbar al desbordar y desplazarse) */}
        <ScrollArea className="flex-1 min-h-0 w-full md:overflow-visible">
        <div className="px-4 pt-2 pb-4 md:px-0 md:pb-0">
        <article className="flex flex-col gap-5">
          {/* Estado solo si está cerrada o pausada */}
          {inactiveStatusLabel && (
            <span className="self-start inline-flex items-center h-7 px-3 rounded-full bg-muted text-xs font-semibold text-muted-foreground">
              {inactiveStatusLabel}
            </span>
          )}

          {/* Empresa tocable para abrir su perfil público */}
          <button
            type="button"
            onClick={() => setIsCompanyProfileOpen(true)}
            className="-mx-2 px-2 py-1.5 min-h-12 flex items-center justify-between gap-3 rounded-xl text-left active:bg-muted transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar className="size-10 rounded-xl border border-border/60 shrink-0 after:hidden">
                {company?.logo_url ? (
                  <AvatarImage
                    src={company.logo_url}
                    alt=""
                    className="rounded-xl object-cover"
                  />
                ) : null}
                <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-xs font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="truncate text-sm font-semibold text-foreground">
                {companyName}
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </button>

          {/* Puesto, sueldo en una línea, chips y ubicación */}
          <div className="flex flex-col gap-3">
            <h1 className="text-[22px] md:text-[26px] font-bold leading-7 text-foreground">
              {vacancy.title}
            </h1>

            <p className="text-lg font-semibold leading-6 text-foreground tabular-nums">
              {formattedSalaryInline}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center h-7 px-3 rounded-full bg-muted text-xs font-medium text-foreground">
                {employmentChip}
              </span>
              <span className="inline-flex items-center h-7 px-3 rounded-full bg-muted text-xs font-medium text-foreground">
                {modalityLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <HugeiconsIcon
                icon={Location01Icon}
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
                className="shrink-0"
              />
              <span className="truncate">{displayLocation}</span>
            </div>
          </div>

          {/* Acerca del puesto (texto limpio sin HTML, 5 líneas + Ver más) */}
          <section className="flex flex-col gap-1.5 pt-1">
            <h2 className="text-base font-semibold leading-6 text-foreground">
              Acerca del puesto
            </h2>
            <p
              className={cn(
                "whitespace-pre-line text-sm leading-relaxed text-muted-foreground",
                !isAboutExpanded && "line-clamp-5"
              )}
            >
              {aboutText ||
                "Consulta los detalles del puesto con la empresa al postularte."}
            </p>
            {shouldClampAbout && (
              <button
                type="button"
                onClick={() => setIsAboutExpanded((prev) => !prev)}
                className="self-start min-h-11 -mt-1 px-0.5 text-sm font-semibold text-primary active:opacity-70 cursor-pointer"
              >
                {isAboutExpanded ? "Ver menos" : "Ver más"}
              </button>
            )}
          </section>

          {/* Requisitos (separados, nunca duplicados) */}
          {requirementItems.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold leading-6 text-foreground">
                Requisitos
              </h2>
              <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-muted-foreground">
                {requirementItems.map((line, idx) => (
                  <li key={`${vacancy.id}-req-${idx}`}>• {line}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Prestaciones en chips */}
          {benefitLines.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold leading-6 text-foreground">
                Prestaciones
              </h2>
              <div className="flex flex-wrap gap-2">
                {benefitLines.map((benefit, idx) => (
                  <span
                    key={`${vacancy.id}-ben-${idx}`}
                    className="inline-flex items-center min-h-8 px-3 py-1 rounded-full bg-muted text-xs font-medium text-foreground"
                  >
                    {benefit}
                  </span>
                ))}
              </div>
            </section>
          )}

          <div className="pt-2 border-t border-border/60 flex items-center justify-end">
            <ReportButton targetType="vacancy" targetId={vacancy.id} />
          </div>
        </article>
        </div>
        </ScrollArea>

      {/* Sheet de perfil público de la empresa */}
      <Sheet open={isCompanyProfileOpen} onOpenChange={setIsCompanyProfileOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[88dvh] overflow-y-auto rounded-t-3xl px-4 pt-3 pb-[calc(24px+env(safe-area-inset-bottom,0px))]"
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <SheetTitle className="text-base font-semibold text-foreground truncate">
              {companyName}
            </SheetTitle>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label="Cerrar perfil de empresa"
                  className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-foreground active:bg-muted cursor-pointer"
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
          <CompanyPublicProfile
            companyName={companyName}
            logoUrl={company?.logo_url}
            industryLabel={company?.industry}
            isVerified={company?.verification_status === "approved"}
            description={company?.description}
            city={cleanCity || displayLocation}
            phone={company?.contact_phone}
            website={company?.website_url}
            isPreview={false}
          />
          {company?.id || vacancy.company_id ? (
            <div className="mt-4 pt-3 border-t border-border/60 flex justify-end">
              <ReportButton
                targetType="company"
                targetId={company?.id ?? vacancy.company_id ?? ""}
              />
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Acción principal fija abajo respetando safe-area-inset-bottom */}
      <div className="shrink-0 border-t border-border/60 bg-background/95 backdrop-blur-md px-4 pt-3 pb-[calc(14px+env(safe-area-inset-bottom,0px))] md:mt-6 md:border-0 md:p-0">
        <div className="mx-auto flex w-full max-w-[540px] flex-col gap-2">
          {application ? (
            <Link
              href="/dashboard/candidate/applications"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-muted text-foreground border border-border text-[15px] font-semibold transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={18}
                strokeWidth={2}
                aria-hidden="true"
                className="text-primary"
              />
              <span>Ya te postulaste</span>
            </Link>
          ) : inactiveStatusLabel ? (
            <button
              type="button"
              disabled
              className="inline-flex h-12 w-full cursor-not-allowed items-center justify-center rounded-xl bg-muted text-[15px] font-semibold text-muted-foreground"
            >
              <span>{inactiveStatusLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep("review")}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Postularme</span>
            </button>
          )}

          {!inactiveStatusLabel &&
            !application &&
            (vacancy.preferred_contact_method === "whatsapp" ||
              vacancy.preferred_contact_method === "both") &&
            (vacancy.contact_phone || company?.contact_phone) && (
              <a
                href={buildWhatsAppUrl(
                  vacancy.contact_phone || company?.contact_phone || "",
                  `Hola, vi la vacante "${vacancy.title}" en K'anPro y me gustaría postularme.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-border bg-card text-sm font-semibold text-foreground transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Contactar por WhatsApp</span>
              </a>
            )}
        </div>
      </div>
    </div>
  );
}
