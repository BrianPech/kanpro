"use client";

import * as React from "react";
import Link from "next/link";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Trash2,
  Upload,
} from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  CompanyDocType,
  CompanyVerificationData,
  CompanyVerificationDoc,
} from "../services/company-verification";
import {
  deleteCompanyVerificationDocumentAction,
  getCompanyVerificationDocumentUrlAction,
  saveCompanyVerificationAction,
  uploadCompanyVerificationDocumentAction,
} from "../actions/verification";
import { optimizeImageForStorage } from "@/lib/storage/optimize-upload";
import { SAT_ISSUER_FISCAL_REGIMES } from "../utils/sat-payroll-catalogs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CompanyVerificationViewProps {
  userId: string;
  initialData: CompanyVerificationData;
}

type VerificationTab = "empresa" | "contacto" | "documentos";
type MobileVerificationStep = "fiscal" | "rep" | "docs" | null;

const GENERIC_RFCS = new Set(["XAXX010101000", "XEXX010101000"]);

const INDUSTRY_OPTIONS = [
  "Hotelería y turismo",
  "Hotelería, Turismo y Gastronomía",
  "Comercio y Retail",
  "Construcción e Inmobiliaria",
  "Servicios de Seguridad y Limpieza",
  "Tecnología & Software",
  "Salud & Bienestar",
  "Finanzas & Banca",
  "Educación & Capacitación",
  "Transporte & Logística",
  "Otro Sector Económico",
];

const DOC_ITEMS: Array<{
  docType: CompanyDocType;
  title: string;
}> = [
  { docType: "acta_constitutiva", title: "Acta constitutiva" },
  {
    docType: "constancia_situacion_fiscal",
    title: "Constancia de situación fiscal",
  },
  {
    docType: "legal_rep_id",
    title: "Identificación oficial del representante",
  },
  { docType: "legal_power", title: "Poder notarial" },
];

const CONTROL_CLASS =
  "h-9 w-full rounded-lg border-input bg-background px-3 text-sm font-normal shadow-none";

const MOBILE_CONTROL_CLASS =
  "h-12 data-[size=default]:h-12 w-full rounded-xl border-input bg-card px-3.5 text-base font-normal shadow-none";

const LABEL_CLASS = "text-xs font-medium text-foreground";
const MOBILE_LABEL_CLASS = "text-sm font-medium text-foreground";

export function CompanyVerificationView({
  userId,
  initialData,
}: CompanyVerificationViewProps) {
  const [fiscalRegime, setFiscalRegime] = React.useState<
    "persona_moral" | "persona_fisica"
  >(initialData.fiscal_regime || initialData.entity_type || "persona_moral");
  const [legalName, setLegalName] = React.useState(initialData.legal_name || "");
  const [companyName, setCompanyName] = React.useState(
    initialData.company_name || ""
  );
  const [rfc, setRfc] = React.useState(initialData.rfc || "");
  const [fiscalAddress, setFiscalAddress] = React.useState(
    initialData.fiscal_address || ""
  );
  const [fiscalRegimeCode, setFiscalRegimeCode] = React.useState(
    initialData.fiscal_regime_code || "601"
  );
  const [fiscalZip, setFiscalZip] = React.useState(initialData.fiscal_zip || "");
  const [imssPatronalRegistry, setImssPatronalRegistry] = React.useState(
    initialData.imss_patronal_registry || ""
  );
  const [employerCurp, setEmployerCurp] = React.useState(
    initialData.employer_curp || ""
  );
  const [industry, setIndustry] = React.useState(initialData.industry || "");
  const [legalRepName, setLegalRepName] = React.useState(
    initialData.legal_rep_name || ""
  );
  const [corporateEmail, setCorporateEmail] = React.useState(
    initialData.corporate_email || ""
  );
  const [contactPhone, setContactPhone] = React.useState(
    initialData.contact_phone || ""
  );
  const [termsAccepted, setTermsAccepted] = React.useState(
    initialData.terms_accepted || false
  );

  const [verificationStatus, setVerificationStatus] = React.useState<
    "pending" | "approved" | "rejected" | "unsubmitted"
  >(initialData.verification_status || "unsubmitted");

  const [documents, setDocuments] = React.useState<
    Record<CompanyDocType, CompanyVerificationDoc | null>
  >(initialData.documents);

  const [activeTab, setActiveTab] = React.useState<VerificationTab>("empresa");
  const [mobileStep, setMobileStep] =
    React.useState<MobileVerificationStep>(null);
  const [isActionsSheetOpen, setIsActionsSheetOpen] = React.useState(false);
  const [isSubmitConfirmOpen, setIsSubmitConfirmOpen] = React.useState(false);
  const [mobileUploadDoc, setMobileUploadDoc] = React.useState<{
    docType: CompanyDocType;
    title: string;
  } | null>(null);
  const mobileFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = React.useRef<HTMLInputElement | null>(null);

  const [isSaving, setIsSaving] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [uploadingDocType, setUploadingDocType] =
    React.useState<CompanyDocType | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = React.useState(false);
  const [uploadModalDoc, setUploadModalDoc] = React.useState<{
    docType: CompanyDocType;
    title: string;
  } | null>(null);
  const [pendingUploadFile, setPendingUploadFile] = React.useState<File | null>(
    null
  );
  const uploadModalInputRef = React.useRef<HTMLInputElement | null>(null);

  const [previewDoc, setPreviewDoc] = React.useState<{
    docType: CompanyDocType;
    title: string;
    url: string;
    fileName: string;
  } | null>(null);

  React.useEffect(() => {
    const handleOpenActions = () => setIsActionsSheetOpen(true);
    window.addEventListener(
      "open-verification-actions-menu",
      handleOpenActions
    );
    return () => {
      window.removeEventListener(
        "open-verification-actions-menu",
        handleOpenActions
      );
    };
  }, []);

  const isPendingReview = verificationStatus === "pending";
  const isApproved = verificationStatus === "approved";
  const isLocked = isPendingReview || isApproved;
  const isReadOnly = isLocked;

  const cleanedRfc = rfc.trim().toUpperCase();
  const isGenericRfc = GENERIC_RFCS.has(cleanedRfc);

  const isRfcValid = React.useMemo(() => {
    if (!cleanedRfc || isGenericRfc) return false;
    if (fiscalRegime === "persona_moral") {
      return (
        cleanedRfc.length === 12 &&
        /^[A-Z&Ñ]{3}\d{6}[A-Z0-9]{3}$/.test(cleanedRfc)
      );
    }
    return (
      cleanedRfc.length === 13 &&
      /^[A-Z&Ñ]{4}\d{6}[A-Z0-9]{3}$/.test(cleanedRfc)
    );
  }, [cleanedRfc, isGenericRfc, fiscalRegime]);

  const rfcErrorMessage = React.useMemo(() => {
    if (!cleanedRfc || isRfcValid) return null;
    if (isGenericRfc) return "Ingresa el RFC de tu empresa";
    return fiscalRegime === "persona_moral"
      ? "Formato de RFC inválido para persona moral (12 caracteres)."
      : "Formato de RFC inválido para persona física (13 caracteres).";
  }, [cleanedRfc, isRfcValid, isGenericRfc, fiscalRegime]);

  const fiscalChecklist = [
    { label: "RFC", isComplete: isRfcValid },
    { label: "Razón social", isComplete: !!legalName.trim() },
    { label: "Nombre comercial", isComplete: !!companyName.trim() },
    { label: "Actividad económica", isComplete: !!industry.trim() },
    { label: "Domicilio fiscal", isComplete: !!fiscalAddress.trim() },
  ];

  const repChecklist = [
    { label: "Representante legal", isComplete: !!legalRepName.trim() },
    { label: "Teléfono", isComplete: !!contactPhone.trim() },
    { label: "Correo corporativo", isComplete: !!corporateEmail.trim() },
  ];

  const docsChecklist = DOC_ITEMS.map(({ docType, title }) => ({
    label: title,
    isComplete: Boolean(documents[docType]),
  }));

  const itemsChecklist = [...fiscalChecklist, ...repChecklist, ...docsChecklist];

  const completedCount = itemsChecklist.filter((item) => item.isComplete).length;
  const totalCount = itemsChecklist.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);
  const missingCount = totalCount - completedCount;

  const fiscalMissingCount = fiscalChecklist.filter((i) => !i.isComplete).length;
  const repMissingCount = repChecklist.filter((i) => !i.isComplete).length;
  const uploadedDocsCount = docsChecklist.filter((i) => i.isComplete).length;
  const docsMissingCount = DOC_ITEMS.length - uploadedDocsCount;

  const companyDataComplete = fiscalMissingCount === 0;
  const contactDataComplete = repMissingCount === 0;

  const missingSummaryText = React.useMemo(() => {
    const parts: string[] = [];
    if (fiscalMissingCount > 0) {
      parts.push(
        ...fiscalChecklist.filter((i) => !i.isComplete).map((i) => i.label)
      );
    }
    if (repMissingCount > 0) {
      parts.push(
        ...repChecklist.filter((i) => !i.isComplete).map((i) => i.label)
      );
    }
    if (docsMissingCount > 0) {
      parts.push(
        docsMissingCount === 1
          ? "1 documento"
          : `${docsMissingCount} documentos`
      );
    }
    if (parts.length === 0) return "";
    const preview = parts.slice(0, 3).join(", ");
    return parts.length > 3
      ? `Falta: ${preview} y ${parts.length - 3} más.`
      : `Falta: ${preview}.`;
  }, [fiscalMissingCount, repMissingCount, docsMissingCount, fiscalChecklist, repChecklist]);

  const openUploadModal = (docType: CompanyDocType, title: string) => {
    setPendingUploadFile(null);
    setUploadModalDoc({ docType, title });
  };

  const handleFileUpload = async (docType: CompanyDocType, file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", {
        description: "El tamaño máximo permitido es de 10 MB.",
      });
      return;
    }

    setUploadingDocType(docType);
    try {
      const { file: preparedFile } = await optimizeImageForStorage(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.82,
      });

      const formData = new FormData();
      formData.append("docType", docType);
      if (userId) {
        formData.append("companyId", userId);
      }
      formData.append("file", preparedFile);

      const uploadRes = await uploadCompanyVerificationDocumentAction(formData);
      if (!uploadRes.success) {
        throw new Error(uploadRes.error);
      }
      const uploadedDoc = uploadRes.data;

      setDocuments((prev) => ({
        ...prev,
        [docType]: uploadedDoc,
      }));

      toast.success("Documento cargado correctamente", {
        description: `Se registró ${uploadedDoc.file_name} en tu expediente digital.`,
      });
    } catch (err: unknown) {
      console.error("Error uploading doc:", err);
      const msg =
        err instanceof Error
          ? err.message
          : "Inténtalo de nuevo o verifica tu archivo.";
      toast.error("Error al subir el documento", {
        description: msg,
      });
    } finally {
      setUploadingDocType(null);
    }
  };

  const handleDeleteDoc = async (docType: CompanyDocType) => {
    if (isReadOnly) {
      toast.warning("Expediente bloqueado", {
        description:
          "No puedes eliminar documentos mientras el expediente está en revisión o validado.",
      });
      return;
    }

    const targetDoc = documents[docType];
    try {
      const deleteRes = await deleteCompanyVerificationDocumentAction({
        companyId: userId || undefined,
        docType,
        docId: targetDoc?.id,
      });
      if (!deleteRes.success) {
        throw new Error(deleteRes.error);
      }

      setDocuments((prev) => ({
        ...prev,
        [docType]: null,
      }));
      setPreviewDoc(null);

      toast.info("Documento eliminado", {
        description: "El archivo se ha removido de tu expediente digital.",
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo remover el archivo.";
      toast.error("Error al eliminar documento", {
        description: msg,
      });
    }
  };

  const handlePreviewDoc = async (
    docType: CompanyDocType,
    title: string,
    doc: CompanyVerificationDoc
  ) => {
    setIsLoadingPreview(true);
    try {
      const urlRes = await getCompanyVerificationDocumentUrlAction({
        companyId: userId || undefined,
        filePath: doc.file_url,
      });
      if (!urlRes.success || !urlRes.data.signedUrl) {
        toast.error("Error al generar vista previa", {
          description:
            !urlRes.success
              ? urlRes.error
              : "No se pudo obtener el enlace seguro de acceso al documento.",
        });
        return;
      }
      setPreviewDoc({
        docType,
        title,
        url: urlRes.data.signedUrl,
        fileName: doc.file_name,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Inténtalo de nuevo más tarde.";
      toast.error("Error al cargar vista previa", {
        description: msg,
      });
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const buildPayload = (submitForReview: boolean) => ({
    companyId: userId || undefined,
    legal_name: legalName.trim(),
    company_name: companyName.trim(),
    rfc: rfc.toUpperCase().trim(),
    fiscal_address: fiscalAddress.trim(),
    fiscal_regime_code: fiscalRegimeCode.trim() || null,
    fiscal_zip: fiscalZip.trim() || null,
    imss_patronal_registry: imssPatronalRegistry.trim() || null,
    employer_curp:
      fiscalRegime === "persona_fisica"
        ? employerCurp.toUpperCase().trim() || null
        : null,
    industry,
    legal_rep_name: legalRepName.trim(),
    corporate_email: corporateEmail.trim(),
    contact_phone: contactPhone.trim(),
    fiscal_regime: fiscalRegime,
    entity_type: fiscalRegime,
    terms_accepted: termsAccepted,
    submitForReview,
  });

  const handleSaveDraft = async (): Promise<boolean> => {
    if (isGenericRfc) {
      toast.error("RFC inválido", {
        description: "Ingresa el RFC de tu empresa",
      });
      return false;
    }

    setIsSaving(true);
    try {
      const res = await saveCompanyVerificationAction(buildPayload(false));

      if (!res.success) {
        throw new Error(res.error);
      }

      toast.success("Avance guardado en borrador");
      return true;
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Ocurrió un error al actualizar los datos.";
      toast.error("Error al guardar borrador", {
        description: msg,
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestSubmit = () => {
    if (completedCount < totalCount) {
      toast.error("Requisitos incompletos", {
        description: missingSummaryText,
      });
      return;
    }
    setTermsAccepted(false);
    setIsSubmitConfirmOpen(true);
  };

  const handleConfirmSubmitVerification = async () => {
    if (!termsAccepted) {
      toast.error("Confirma la autenticidad de tus datos para enviar");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await saveCompanyVerificationAction({
        ...buildPayload(true),
        terms_accepted: true,
      });

      if (!res.success) {
        throw new Error(res.error);
      }

      setIsSubmitConfirmOpen(false);
      setVerificationStatus("pending");
      toast.success("¡Expediente enviado a revisión!", {
        description:
          "El equipo legal de K'anPro revisará tus documentos. Te notificaremos al validar.",
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo procesar la verificación.";
      toast.error("Error al enviar solicitud", {
        description: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusPill = isApproved
    ? { label: "Verificada", className: "bg-success text-success-foreground" }
    : isPendingReview
      ? {
          label: "En revisión",
          className:
            "bg-[#e8f2fb] text-[#184c78] dark:bg-[#213748] dark:text-[#abd6f5]",
        }
      : verificationStatus === "rejected"
        ? { label: "Rechazada", className: "bg-destructive/15 text-destructive" }
        : { label: "Borrador", className: "bg-muted text-muted-foreground" };

  const progressHeading = isApproved
    ? "Expediente aprobado"
    : isPendingReview
      ? "Expediente enviado"
      : completedCount === totalCount
        ? "Expediente listo para enviar"
        : "Completa los requisitos pendientes";

  const formatStepStatus = (missing: number) => {
    if (missing === 0) return "Completo";
    return missing === 1 ? "Falta 1" : `Faltan ${missing}`;
  };

  return (
    <div className="w-full font-sans">
      {/* ==================== VISTA MÓVIL (ÍNDICE DE PASOS) ==================== */}
      <div className="md:hidden flex flex-col gap-5 pb-32">
        {/* Estado y barra de progreso (sin título grande ni instrucciones) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-foreground tabular-nums">
              {statusPill.label} · {completedCount} de {totalCount}
            </span>
          </div>
          <div
            className="h-1.5 w-full rounded-full bg-muted overflow-hidden"
            role="progressbar"
            aria-valuenow={isApproved ? 100 : progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso de verificación"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${isApproved ? 100 : progressPercent}%` }}
            />
          </div>
        </div>

        {/* Lista de pasos */}
        <div className="flex flex-col divide-y divide-border/70 rounded-2xl border border-border bg-card overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileStep("fiscal")}
            className="flex w-full min-h-[60px] items-center justify-between gap-3 px-4 py-3 text-left active:bg-muted transition-colors cursor-pointer"
          >
            <span className="text-sm font-semibold text-foreground">
              Datos fiscales
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <span
                className={cn(
                  "text-xs font-medium tabular-nums",
                  fiscalMissingCount === 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              >
                {formatStepStatus(fiscalMissingCount)}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileStep("rep")}
            className="flex w-full min-h-[60px] items-center justify-between gap-3 px-4 py-3 text-left active:bg-muted transition-colors cursor-pointer"
          >
            <span className="text-sm font-semibold text-foreground">
              Representante
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <span
                className={cn(
                  "text-xs font-medium tabular-nums",
                  repMissingCount === 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              >
                {formatStepStatus(repMissingCount)}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileStep("docs")}
            className="flex w-full min-h-[60px] items-center justify-between gap-3 px-4 py-3 text-left active:bg-muted transition-colors cursor-pointer"
          >
            <span className="text-sm font-semibold text-foreground">
              Documentos
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <span
                className={cn(
                  "text-xs font-medium tabular-nums",
                  uploadedDocsCount === DOC_ITEMS.length
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              >
                {uploadedDocsCount} de {DOC_ITEMS.length}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
            </span>
          </button>
        </div>

        {/* Botón fijo inferior: Enviar a revisión */}
        {!isLocked && (
          <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur-md px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] flex flex-col gap-2">
            <Button
              type="button"
              disabled={isSubmitting || isSaving || missingCount > 0}
              onClick={handleRequestSubmit}
              className="w-full h-12 rounded-xl text-[15px] font-semibold cursor-pointer disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
            >
              {isSubmitting ? "Enviando..." : "Enviar a revisión"}
            </Button>
            {missingCount > 0 && (
              <p className="text-center text-xs leading-4 text-muted-foreground">
                {missingSummaryText}
              </p>
            )}
          </div>
        )}
      </div>

      {/* ==================== SUBPANTALLAS MÓVILES ==================== */}
      {mobileStep !== null && (
        <div className="md:hidden fixed inset-0 z-[60] bg-background flex flex-col">
          <header className="sticky top-0 z-10 flex min-h-14 shrink-0 items-center gap-1 border-b border-border/60 bg-background/95 backdrop-blur-md px-4 pt-[env(safe-area-inset-top,0px)]">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileStep(null)}
              aria-label="Regresar a Verificación"
              className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Button>
            <h2 className="text-lg font-semibold leading-6 text-foreground truncate">
              {mobileStep === "fiscal"
                ? "Datos fiscales"
                : mobileStep === "rep"
                  ? "Representante"
                  : "Documentos"}
            </h2>
          </header>

          <div className="flex-1 overflow-y-auto px-4 pt-5 pb-28">
            {mobileStep === "fiscal" && (
              <div className="flex flex-col gap-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="m_verif_fiscal_regime"
                    className={MOBILE_LABEL_CLASS}
                  >
                    Tipo de persona
                  </Label>
                  <Select
                    value={fiscalRegime}
                    disabled={isReadOnly}
                    onValueChange={(val) =>
                      setFiscalRegime(val as "persona_moral" | "persona_fisica")
                    }
                  >
                    <SelectTrigger
                      id="m_verif_fiscal_regime"
                      className={MOBILE_CONTROL_CLASS}
                    >
                      <SelectValue>
                        {fiscalRegime === "persona_moral"
                          ? "Persona moral"
                          : "Persona física"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="z-[70]">
                      <SelectItem value="persona_moral">Persona moral</SelectItem>
                      <SelectItem value="persona_fisica">
                        Persona física
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="m_verif_rfc" className={MOBILE_LABEL_CLASS}>
                      RFC
                    </Label>
                    {!isRfcValid && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Input
                    id="m_verif_rfc"
                    disabled={isReadOnly}
                    value={rfc}
                    onChange={(e) => setRfc(e.target.value.toUpperCase())}
                    maxLength={fiscalRegime === "persona_moral" ? 12 : 13}
                    placeholder={
                      fiscalRegime === "persona_moral"
                        ? "ABC123456T1A"
                        : "ABCD123456T1A"
                    }
                    className={cn(
                      MOBILE_CONTROL_CLASS,
                      "font-mono uppercase",
                      !isRfcValid &&
                        (rfcErrorMessage
                          ? "border-destructive"
                          : "border-amber-500/70")
                    )}
                  />
                  {rfcErrorMessage && (
                    <p className="text-xs text-destructive">{rfcErrorMessage}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="m_verif_legal_name"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Razón social
                    </Label>
                    {!legalName.trim() && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Input
                    id="m_verif_legal_name"
                    disabled={isReadOnly}
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="Ej. Hoteles del Sureste S.A. de C.V."
                    className={cn(
                      MOBILE_CONTROL_CLASS,
                      !legalName.trim() && "border-amber-500/70"
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="m_verif_company_name"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Nombre comercial
                    </Label>
                    {!companyName.trim() && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Input
                    id="m_verif_company_name"
                    disabled={isReadOnly}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Ej. Hotel Tierra Maya"
                    className={cn(
                      MOBILE_CONTROL_CLASS,
                      !companyName.trim() && "border-amber-500/70"
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="m_verif_industry"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Actividad económica
                    </Label>
                    {!industry.trim() && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Select
                    value={industry}
                    disabled={isReadOnly}
                    onValueChange={(val) => setIndustry(val || "")}
                  >
                    <SelectTrigger
                      id="m_verif_industry"
                      className={cn(
                        MOBILE_CONTROL_CLASS,
                        !industry.trim() && "border-amber-500/70"
                      )}
                    >
                      <SelectValue placeholder="Selecciona un giro" />
                    </SelectTrigger>
                    <SelectContent className="z-[70]">
                      {INDUSTRY_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="m_verif_fiscal_address"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Domicilio fiscal
                    </Label>
                    {!fiscalAddress.trim() && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Input
                    id="m_verif_fiscal_address"
                    disabled={isReadOnly}
                    value={fiscalAddress}
                    onChange={(e) => setFiscalAddress(e.target.value)}
                    placeholder="Calle, número, colonia, ciudad"
                    className={cn(
                      MOBILE_CONTROL_CLASS,
                      !fiscalAddress.trim() && "border-amber-500/70"
                    )}
                  />
                </div>

                <div className="border-t border-border/60 pt-4 mt-1 flex flex-col gap-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Datos SAT e IMSS (opcionales para nómina)
                  </span>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="m_verif_fiscal_regime_code"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Régimen fiscal SAT
                    </Label>
                    <Select
                      value={fiscalRegimeCode}
                      disabled={isReadOnly}
                      onValueChange={(val) => setFiscalRegimeCode(val || "601")}
                    >
                      <SelectTrigger
                        id="m_verif_fiscal_regime_code"
                        className={MOBILE_CONTROL_CLASS}
                      >
                        <SelectValue placeholder="Selecciona régimen SAT" />
                      </SelectTrigger>
                      <SelectContent className="z-[70]">
                        {SAT_ISSUER_FISCAL_REGIMES.map((opt) => (
                          <SelectItem key={opt.code} value={opt.code}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="m_verif_fiscal_zip"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Código postal fiscal
                    </Label>
                    <Input
                      id="m_verif_fiscal_zip"
                      disabled={isReadOnly}
                      inputMode="numeric"
                      maxLength={5}
                      value={fiscalZip}
                      onChange={(e) =>
                        setFiscalZip(
                          e.target.value.replace(/\D/g, "").slice(0, 5)
                        )
                      }
                      placeholder="77500"
                      className={cn(MOBILE_CONTROL_CLASS, "font-mono")}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="m_verif_imss_patronal"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Registro Patronal IMSS
                    </Label>
                    <Input
                      id="m_verif_imss_patronal"
                      disabled={isReadOnly}
                      maxLength={30}
                      value={imssPatronalRegistry}
                      onChange={(e) =>
                        setImssPatronalRegistry(e.target.value.toUpperCase())
                      }
                      placeholder="Ej. A7025105103"
                      className={cn(
                        MOBILE_CONTROL_CLASS,
                        "font-mono uppercase"
                      )}
                    />
                  </div>

                  {fiscalRegime === "persona_fisica" && (
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="m_verif_employer_curp"
                        className={MOBILE_LABEL_CLASS}
                      >
                        CURP del patrón
                      </Label>
                      <Input
                        id="m_verif_employer_curp"
                        disabled={isReadOnly}
                        maxLength={18}
                        value={employerCurp}
                        onChange={(e) =>
                          setEmployerCurp(
                            e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]/g, "")
                              .slice(0, 18)
                          )
                        }
                        placeholder="18 caracteres"
                        className={cn(
                          MOBILE_CONTROL_CLASS,
                          "font-mono uppercase"
                        )}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {mobileStep === "rep" && (
              <div className="flex flex-col gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="m_verif_rep_name"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Nombre del representante legal
                    </Label>
                    {!legalRepName.trim() && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Input
                    id="m_verif_rep_name"
                    disabled={isReadOnly}
                    value={legalRepName}
                    onChange={(e) => setLegalRepName(e.target.value)}
                    placeholder="Nombre y apellidos"
                    className={cn(
                      MOBILE_CONTROL_CLASS,
                      !legalRepName.trim() && "border-amber-500/70"
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="m_verif_phone"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Teléfono de contacto
                    </Label>
                    {!contactPhone.trim() && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Input
                    id="m_verif_phone"
                    type="tel"
                    disabled={isReadOnly}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+52 999 000 0123"
                    className={cn(
                      MOBILE_CONTROL_CLASS,
                      !contactPhone.trim() && "border-amber-500/70"
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="m_verif_email"
                      className={MOBILE_LABEL_CLASS}
                    >
                      Correo corporativo
                    </Label>
                    {!corporateEmail.trim() && (
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </div>
                  <Input
                    id="m_verif_email"
                    type="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    disabled={isReadOnly}
                    value={corporateEmail}
                    onChange={(e) => setCorporateEmail(e.target.value)}
                    placeholder="rh@empresa.com"
                    className={cn(
                      MOBILE_CONTROL_CLASS,
                      !corporateEmail.trim() && "border-amber-500/70"
                    )}
                  />
                </div>
              </div>
            )}

            {mobileStep === "docs" && (
              <div className="flex flex-col gap-3">
                {DOC_ITEMS.map(({ docType, title }) => {
                  const doc = documents[docType];
                  const isUploading = uploadingDocType === docType;

                  return (
                    <div
                      key={docType}
                      className={cn(
                        "rounded-2xl border bg-card p-4 flex flex-col gap-3",
                        doc ? "border-border" : "border-amber-500/50"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-sm font-semibold leading-5 text-foreground">
                            {title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {doc ? doc.file_name : "PDF, JPG o PNG · máx. 10 MB"}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                            doc
                              ? "bg-success text-success-foreground"
                              : "bg-warning text-warning-foreground"
                          )}
                        >
                          {doc ? "Subido" : "Pendiente"}
                        </span>
                      </div>

                      {doc ? (
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isLoadingPreview}
                            onClick={() => handlePreviewDoc(docType, title, doc)}
                            className="h-11 rounded-xl text-sm font-medium cursor-pointer"
                          >
                            Ver
                          </Button>
                          {!isReadOnly && (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={isUploading}
                              onClick={() =>
                                setMobileUploadDoc({ docType, title })
                              }
                              className="h-11 rounded-xl text-sm font-medium cursor-pointer"
                            >
                              {isUploading ? "Subiendo..." : "Reemplazar"}
                            </Button>
                          )}
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isReadOnly || isUploading}
                          onClick={() => setMobileUploadDoc({ docType, title })}
                          className="w-full h-11 rounded-xl text-sm font-semibold cursor-pointer gap-2"
                        >
                          <Upload aria-hidden="true" className="size-4" />
                          <span>{isUploading ? "Subiendo..." : "Subir"}</span>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!isReadOnly && (
            <div className="fixed bottom-0 inset-x-0 z-10 border-t border-border/60 bg-background/95 backdrop-blur-md px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))]">
              <Button
                type="button"
                disabled={isSaving || uploadingDocType !== null}
                onClick={async () => {
                  if (mobileStep === "docs") {
                    setMobileStep(null);
                    return;
                  }
                  const ok = await handleSaveDraft();
                  if (ok) setMobileStep(null);
                }}
                className="w-full h-12 rounded-xl text-[15px] font-semibold cursor-pointer"
              >
                {isSaving
                  ? "Guardando..."
                  : mobileStep === "docs"
                    ? "Listo"
                    : "Guardar"}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Inputs ocultos para cámara y archivo en móvil */}
      <input
        ref={mobileFileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const target = mobileUploadDoc;
          e.target.value = "";
          setMobileUploadDoc(null);
          if (file && target) {
            void handleFileUpload(target.docType, file);
          }
        }}
      />
      <input
        ref={mobileCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const target = mobileUploadDoc;
          e.target.value = "";
          setMobileUploadDoc(null);
          if (file && target) {
            void handleFileUpload(target.docType, file);
          }
        }}
      />

      {/* Sheet móvil: elegir archivo o cámara para documento */}
      <Sheet
        open={mobileUploadDoc !== null}
        onOpenChange={(open) => !open && setMobileUploadDoc(null)}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="md:hidden z-[75] rounded-t-3xl px-4 pt-3 pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30"
          />
          <SheetHeader className="text-left px-2 pb-2">
            <SheetTitle className="text-base font-semibold text-foreground">
              {mobileUploadDoc?.title}
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-col divide-y divide-border/60">
            <button
              type="button"
              onClick={() => mobileCameraInputRef.current?.click()}
              className="flex min-h-[52px] items-center gap-3 px-2 text-left text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer"
            >
              <Camera
                aria-hidden="true"
                className="size-5 text-muted-foreground"
              />
              <span>Tomar foto con cámara</span>
            </button>
            <button
              type="button"
              onClick={() => mobileFileInputRef.current?.click()}
              className="flex min-h-[52px] items-center gap-3 px-2 text-left text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer"
            >
              <Upload
                aria-hidden="true"
                className="size-5 text-muted-foreground"
              />
              <span>Elegir archivo (PDF, JPG o PNG)</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Sheet móvil: menú ⋯ de Verificación */}
      <Sheet open={isActionsSheetOpen} onOpenChange={setIsActionsSheetOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="md:hidden z-[70] rounded-t-3xl px-4 pt-3 pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30"
          />
          <SheetHeader className="text-left px-2 pb-2">
            <SheetTitle className="text-base font-semibold text-foreground">
              Opciones
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-col divide-y divide-border/60">
            {!isLocked && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setIsActionsSheetOpen(false);
                  void handleSaveDraft();
                }}
                className="flex min-h-[52px] items-center gap-3 px-2 text-left text-sm font-medium text-foreground active:bg-muted rounded-xl cursor-pointer"
              >
                <span>{isSaving ? "Guardando..." : "Guardar borrador"}</span>
              </button>
            )}
            <div className="px-2 py-3 text-xs text-muted-foreground">
              {isApproved
                ? "Tu empresa cuenta con el sello de verificación."
                : isPendingReview
                  ? "Expediente en revisión. Te avisaremos al validar."
                  : missingCount === 0
                    ? "Todos los requisitos están listos para enviar."
                    : missingSummaryText}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* ==================== VISTA ESCRITORIO ==================== */}
      <div className="hidden md:flex flex-col gap-5 w-full pb-12">
      {/* Header limpio con acciones principales arriba */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
              Verificación de empresa
            </h1>
            <Badge
              variant="outline"
              className={cn(
                "border-transparent text-xs font-medium",
                statusPill.className
              )}
            >
              {statusPill.label}
            </Badge>
          </div>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            {companyName?.trim() || "Tu empresa"} · Expediente de verificación
          </p>
        </div>

        {!isLocked && (
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving || isSubmitting}
              onClick={handleSaveDraft}
              className="rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isSaving ? "Guardando..." : "Guardar borrador"}
            </Button>

            <Button
              type="button"
              disabled={isSubmitting || isSaving || completedCount < totalCount}
              onClick={handleRequestSubmit}
              className="rounded-lg cursor-pointer"
            >
              {isSubmitting ? "Enviando..." : "Enviar a revisión"}
            </Button>
          </div>
        )}
      </div>

      {/* Única card de la vista: Progress Card limpia (sin botones repetidos) */}
      <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            {progressHeading}
          </h2>
          <span className="text-xs font-medium text-primary tabular-nums">
            {isApproved && completedCount < totalCount
              ? `Verificación aprobada (${completedCount}/${totalCount} campos registrados)`
              : `${completedCount} de ${totalCount} requisitos completos`}
          </span>
        </div>

        <div
          className="h-1.5 w-full rounded-full bg-muted overflow-hidden"
          role="progressbar"
          aria-valuenow={isApproved ? 100 : progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso de verificación"
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${isApproved ? 100 : progressPercent}%` }}
          />
        </div>

        <p className="text-xs text-muted-foreground">
          {isApproved
            ? "Tu empresa cuenta con el sello oficial de verificación."
            : isPendingReview
              ? "Te avisaremos cuando haya una actualización de la revisión."
              : completedCount === totalCount
                ? "Todos los requisitos están completos. Acepta el consentimiento y envía tu expediente."
                : "Avanza por cada pestaña en orden, guarda tu borrador y adjunta los documentos requeridos."}
        </p>
      </div>

      {/* Pestañas ordenadas como flujo guiado */}
      <div className="flex flex-col gap-5">
        <Tabs
          value={activeTab}
          onValueChange={(val) => {
            if (
              val === "empresa" ||
              val === "contacto" ||
              val === "documentos"
            ) {
              setActiveTab(val);
            }
          }}
        >
          <TabsList
            variant="line"
            className="w-full justify-start border-b border-border rounded-none p-0 h-auto gap-5 flex-wrap"
          >
            <TabsTrigger
              value="empresa"
              className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer gap-2"
            >
              <span>Datos de la empresa</span>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                  companyDataComplete
                    ? "bg-success text-success-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {companyDataComplete ? "Completo" : "Pendiente"}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="contacto"
              className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer gap-2"
            >
              <span>Representante y contacto</span>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                  contactDataComplete
                    ? "bg-success text-success-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {contactDataComplete ? "Completo" : "Pendiente"}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="documentos"
              className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer gap-2"
            >
              <span>Documentos</span>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                  uploadedDocsCount === DOC_ITEMS.length
                    ? "bg-success text-success-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {uploadedDocsCount}/{DOC_ITEMS.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Tab 1: Formulario en 1 columna centrada (max-w-2xl) — Datos de la empresa */}
        {activeTab === "empresa" && (
          <div className="w-full max-w-2xl mx-auto divide-y divide-border/60">
            <section className="pb-6 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Identificación fiscal
              </h3>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="verif_fiscal_regime" className={LABEL_CLASS}>
                      Tipo de persona
                    </Label>
                    <Select
                      value={fiscalRegime}
                      disabled={isReadOnly}
                      onValueChange={(val) =>
                        setFiscalRegime(val as "persona_moral" | "persona_fisica")
                      }
                    >
                      <SelectTrigger
                        id="verif_fiscal_regime"
                        className={CONTROL_CLASS}
                      >
                        <SelectValue>
                          {fiscalRegime === "persona_moral"
                            ? "Persona moral"
                            : "Persona física"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="persona_moral">
                          Persona moral
                        </SelectItem>
                        <SelectItem value="persona_fisica">
                          Persona física
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="verif_rfc" className={LABEL_CLASS}>
                      RFC
                    </Label>
                    <Input
                      id="verif_rfc"
                      disabled={isReadOnly}
                      value={rfc}
                      onChange={(e) => setRfc(e.target.value.toUpperCase())}
                      maxLength={fiscalRegime === "persona_moral" ? 12 : 13}
                      placeholder={
                        fiscalRegime === "persona_moral"
                          ? "ABC123456T1A"
                          : "ABCD123456T1A"
                      }
                      className={cn(CONTROL_CLASS, "font-mono uppercase")}
                    />
                    {rfcErrorMessage && (
                      <p className="text-xs text-destructive">
                        {rfcErrorMessage}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="verif_legal_name" className={LABEL_CLASS}>
                    Razón social
                  </Label>
                  <Input
                    id="verif_legal_name"
                    disabled={isReadOnly}
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="Ej. Hoteles del Sureste S.A. de C.V."
                    className={CONTROL_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="verif_company_name" className={LABEL_CLASS}>
                    Nombre comercial
                  </Label>
                  <Input
                    id="verif_company_name"
                    disabled={isReadOnly}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Ej. Hotel Tierra Maya"
                    className={CONTROL_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="verif_industry" className={LABEL_CLASS}>
                    Actividad económica
                  </Label>
                  <Select
                    value={industry}
                    disabled={isReadOnly}
                    onValueChange={(val) => setIndustry(val || "")}
                  >
                    <SelectTrigger id="verif_industry" className={CONTROL_CLASS}>
                      <SelectValue placeholder="Selecciona un giro" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDUSTRY_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="verif_fiscal_address" className={LABEL_CLASS}>
                    Domicilio fiscal
                  </Label>
                  <Input
                    id="verif_fiscal_address"
                    disabled={isReadOnly}
                    value={fiscalAddress}
                    onChange={(e) => setFiscalAddress(e.target.value)}
                    placeholder="Calle, número, colonia, ciudad"
                    className={CONTROL_CLASS}
                  />
                </div>
              </div>
            </section>

            <section className="pt-6 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Datos SAT e IMSS (CFDI de nómina)
              </h3>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="verif_fiscal_regime_code"
                      className={LABEL_CLASS}
                    >
                      Régimen fiscal SAT (emisor)
                    </Label>
                    <Select
                      value={fiscalRegimeCode}
                      disabled={isReadOnly}
                      onValueChange={(val) => setFiscalRegimeCode(val || "601")}
                    >
                      <SelectTrigger
                        id="verif_fiscal_regime_code"
                        className={CONTROL_CLASS}
                      >
                        <SelectValue placeholder="Selecciona régimen SAT" />
                      </SelectTrigger>
                      <SelectContent>
                        {SAT_ISSUER_FISCAL_REGIMES.map((opt) => (
                          <SelectItem key={opt.code} value={opt.code}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="verif_fiscal_zip" className={LABEL_CLASS}>
                      Código postal fiscal
                    </Label>
                    <Input
                      id="verif_fiscal_zip"
                      disabled={isReadOnly}
                      inputMode="numeric"
                      maxLength={5}
                      value={fiscalZip}
                      onChange={(e) =>
                        setFiscalZip(e.target.value.replace(/\D/g, "").slice(0, 5))
                      }
                      placeholder="77500"
                      className={cn(CONTROL_CLASS, "font-mono")}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="verif_imss_patronal" className={LABEL_CLASS}>
                    Registro Patronal IMSS
                  </Label>
                  <Input
                    id="verif_imss_patronal"
                    disabled={isReadOnly}
                    maxLength={30}
                    value={imssPatronalRegistry}
                    onChange={(e) =>
                      setImssPatronalRegistry(e.target.value.toUpperCase())
                    }
                    placeholder="Ej. A7025105103"
                    className={cn(CONTROL_CLASS, "font-mono uppercase")}
                  />
                </div>

                {fiscalRegime === "persona_fisica" && (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="verif_employer_curp"
                      className={LABEL_CLASS}
                    >
                      CURP del patrón (obligatoria para Persona Física)
                    </Label>
                    <Input
                      id="verif_employer_curp"
                      disabled={isReadOnly}
                      maxLength={18}
                      value={employerCurp}
                      onChange={(e) =>
                        setEmployerCurp(
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, "")
                            .slice(0, 18)
                        )
                      }
                      placeholder="18 caracteres"
                      className={cn(CONTROL_CLASS, "font-mono uppercase")}
                    />
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Tab 2: Formulario en 1 columna centrada (max-w-2xl) — Representante y contacto */}
        {activeTab === "contacto" && (
          <section className="w-full max-w-2xl mx-auto space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Representante legal y contacto corporativo
            </h3>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="verif_rep_name" className={LABEL_CLASS}>
                  Nombre completo del representante legal
                </Label>
                <Input
                  id="verif_rep_name"
                  disabled={isReadOnly}
                  value={legalRepName}
                  onChange={(e) => setLegalRepName(e.target.value)}
                  placeholder="Nombre y apellidos"
                  className={CONTROL_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="verif_phone" className={LABEL_CLASS}>
                  Teléfono de contacto
                </Label>
                <Input
                  id="verif_phone"
                  type="tel"
                  disabled={isReadOnly}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+52 999 000 0123"
                  className={CONTROL_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="verif_email" className={LABEL_CLASS}>
                  Correo corporativo
                </Label>
                <Input
                  id="verif_email"
                  type="email"
                  disabled={isReadOnly}
                  value={corporateEmail}
                  onChange={(e) => setCorporateEmail(e.target.value)}
                  placeholder="rh@empresa.com"
                  className={CONTROL_CLASS}
                />
              </div>
            </div>
          </section>
        )}

        {/* Tab 3: Tabla plana de Documentos */}
        {activeTab === "documentos" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <p>
                Adjunta archivos legibles en PDF, JPG o PNG. Máximo 10 MB por
                archivo.
              </p>
              <span className="tabular-nums">
                Mostrando {DOC_ITEMS.length} de {DOC_ITEMS.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border/70 hover:bg-transparent">
                    <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                      Documento
                    </TableHead>
                    <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                      Archivo
                    </TableHead>
                    <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                      Estado
                    </TableHead>
                    <TableHead className="h-9 px-3 text-right text-xs font-medium text-muted-foreground">
                      Acción
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {DOC_ITEMS.map(({ docType, title }) => {
                    const doc = documents[docType];
                    const isUploading = uploadingDocType === docType;

                    return (
                      <TableRow
                        key={docType}
                        className="border-b border-border/60 hover:bg-muted/30"
                      >
                        <TableCell className="py-3 px-3 font-medium text-sm text-foreground">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText
                              aria-hidden="true"
                              className="size-4 text-muted-foreground shrink-0"
                            />
                            <span className="truncate">{title}</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 px-3 text-xs text-muted-foreground max-w-[260px]">
                          <span className="block truncate">
                            {doc ? doc.file_name : "Sin archivo adjunto"}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 px-3">
                          {doc ? (
                            <span className="inline-flex items-center rounded-full bg-success text-success-foreground px-2.5 py-0.5 text-[11px] font-medium">
                              Adjunto
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-warning text-warning-foreground px-2.5 py-0.5 text-[11px] font-medium">
                              Pendiente
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-3 px-3 text-right">
                          {doc ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isLoadingPreview}
                              onClick={() => handlePreviewDoc(docType, title, doc)}
                              className="h-8 px-3 rounded-lg text-xs cursor-pointer"
                            >
                              Ver archivo
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isReadOnly || isUploading}
                              onClick={() => openUploadModal(docType, title)}
                              className="h-8 px-3 rounded-lg text-xs cursor-pointer"
                            >
                              {isUploading ? "Subiendo..." : "Adjuntar"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Resumen de requisitos en escritorio */}
      <div className="border-t border-border/60 pt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {isPendingReview
            ? "Expediente en revisión."
            : isApproved
              ? "Expediente aprobado."
              : missingCount === 0
                ? `Los ${totalCount} requisitos están completos. Pulsa "Enviar a revisión" para confirmar.`
                : missingSummaryText}
        </p>
      </div>
      </div>

      {/* Confirmación de autenticidad al enviar (sin venir marcada) */}
      <Dialog
        open={isSubmitConfirmOpen}
        onOpenChange={(open) => {
          setIsSubmitConfirmOpen(open);
          if (!open) setTermsAccepted(false);
        }}
      >
        <DialogContent className="z-[80] sm:max-w-[440px] rounded-2xl p-6 gap-5">
          <DialogHeader className="text-left gap-1.5">
            <DialogTitle className="text-lg font-semibold text-foreground">
              Enviar expediente a revisión
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Mientras esté en revisión no podrás editar los datos ni cambiar
              los documentos.
            </DialogDescription>
          </DialogHeader>

          <label
            htmlFor="verification-confirm-terms"
            className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3.5 cursor-pointer select-none"
          >
            <Checkbox
              id="verification-confirm-terms"
              checked={termsAccepted}
              onCheckedChange={(checked) => setTermsAccepted(Boolean(checked))}
              className="mt-0.5"
            />
            <span className="text-sm leading-5 text-foreground">
              Confirmo que los datos y documentos son auténticos y acepto los{" "}
              <Link
                href="/terms"
                className="text-primary font-medium hover:underline"
              >
                Términos
              </Link>{" "}
              y el{" "}
              <Link
                href="/privacy"
                className="text-primary font-medium hover:underline"
              >
                Aviso de privacidad
              </Link>
              .
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setIsSubmitConfirmOpen(false)}
              className="h-11 sm:h-10 rounded-xl sm:rounded-lg cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={!termsAccepted || isSubmitting}
              onClick={handleConfirmSubmitVerification}
              className="h-11 sm:h-10 rounded-xl sm:rounded-lg font-semibold cursor-pointer"
            >
              {isSubmitting ? "Enviando..." : "Confirmar y enviar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Adjuntar documento */}
      <Dialog
        open={!!uploadModalDoc}
        onOpenChange={(open) => {
          if (!open) {
            setUploadModalDoc(null);
            setPendingUploadFile(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[460px] rounded-xl p-6 gap-4"
        >
          <DialogHeader className="gap-1 text-left">
            <DialogTitle className="text-lg font-semibold text-foreground">
              Adjuntar documento
            </DialogTitle>
            <DialogDescription className="text-sm font-medium text-foreground">
              {uploadModalDoc?.title}
            </DialogDescription>
            <p className="text-xs text-muted-foreground">
              PDF, JPG o PNG · máximo 10 MB
            </p>
          </DialogHeader>

          <button
            type="button"
            onClick={() => uploadModalInputRef.current?.click()}
            className="w-full rounded-lg bg-muted/60 hover:bg-muted/80 border border-border p-4 text-left transition-colors cursor-pointer"
          >
            <p className="text-sm font-medium text-foreground truncate">
              {pendingUploadFile
                ? pendingUploadFile.name
                : "Seleccionar archivo..."}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {pendingUploadFile
                ? `${(pendingUploadFile.size / (1024 * 1024)).toFixed(2)} MB listo para adjuntar`
                : "Haz clic para elegir un archivo desde tu dispositivo"}
            </p>
          </button>

          <input
            ref={uploadModalInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            aria-label={`Seleccionar archivo para ${uploadModalDoc?.title || "documento"}`}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setPendingUploadFile(file);
              }
              e.target.value = "";
            }}
            className="hidden"
          />

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUploadModalDoc(null);
                setPendingUploadFile(null);
              }}
              className="rounded-lg cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={
                !pendingUploadFile ||
                !uploadModalDoc ||
                uploadingDocType !== null
              }
              onClick={async () => {
                if (!uploadModalDoc || !pendingUploadFile) return;
                await handleFileUpload(uploadModalDoc.docType, pendingUploadFile);
                setUploadModalDoc(null);
                setPendingUploadFile(null);
              }}
              className="rounded-lg cursor-pointer"
            >
              {uploadingDocType ? "Subiendo..." : "Adjuntar archivo"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* PDF / Image Preview Modal */}
      <Dialog
        open={!!previewDoc}
        onOpenChange={(open) => !open && setPreviewDoc(null)}
      >
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto p-6 space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <FileText aria-hidden="true" className="size-5 text-primary" />
              {previewDoc?.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {previewDoc?.fileName}
            </DialogDescription>
          </DialogHeader>

          <div className="p-3 bg-muted/30 border border-border rounded-xl flex flex-col items-center justify-center text-center space-y-3">
            {previewDoc?.url && (
              <div className="w-full space-y-3">
                {previewDoc.fileName.toLowerCase().endsWith(".pdf") ? (
                  <iframe
                    src={previewDoc.url}
                    className="w-full h-96 rounded-lg border border-border bg-white"
                    title={previewDoc.title}
                  />
                ) : (
                  <div className="flex justify-center p-2">
                    <img
                      src={previewDoc.url}
                      alt={previewDoc.title}
                      className="max-h-96 rounded-lg object-contain border border-border"
                    />
                  </div>
                )}

                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90"
                  >
                    <span>Abrir en pestaña completa</span>
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>

                  {!isReadOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleDeleteDoc(previewDoc.docType)}
                      className="h-8 px-3 rounded-lg text-xs font-medium text-destructive hover:text-destructive gap-1.5 cursor-pointer"
                    >
                      <Trash2 aria-hidden="true" className="size-3.5" />
                      <span>Eliminar archivo</span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
