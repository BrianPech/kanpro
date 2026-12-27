"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, FileText, Trash2 } from "@/components/ui/icons";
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
import { CompanyPacOnboardingCard } from "./company-pac-onboarding-card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CompanyVerificationViewProps {
  userId: string;
  initialData: CompanyVerificationData;
}

type VerificationTab = "empresa" | "contacto" | "documentos" | "cfdi";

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

const LABEL_CLASS = "text-xs font-medium text-foreground";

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

  const isPendingReview = verificationStatus === "pending";
  const isApproved = verificationStatus === "approved";
  const isLocked = isPendingReview || isApproved;
  const isReadOnly = isLocked;

  const isRfcValid = React.useMemo(() => {
    const cleaned = rfc.trim().toUpperCase();
    if (fiscalRegime === "persona_moral") {
      return (
        cleaned.length === 12 && /^[A-Z&Ñ]{3}\d{6}[A-Z0-9]{3}$/.test(cleaned)
      );
    }
    return cleaned.length === 13 && /^[A-Z&Ñ]{4}\d{6}[A-Z0-9]{3}$/.test(cleaned);
  }, [rfc, fiscalRegime]);

  const itemsChecklist = [
    { label: "Razón social", isComplete: !!legalName.trim() },
    { label: "Acta constitutiva", isComplete: !!documents.acta_constitutiva },
    { label: "RFC", isComplete: isRfcValid },
    {
      label: "Constancia fiscal",
      isComplete: !!documents.constancia_situacion_fiscal,
    },
    { label: "Domicilio fiscal", isComplete: !!fiscalAddress.trim() },
    { label: "Nombre comercial", isComplete: !!companyName.trim() },
    { label: "Actividad económica", isComplete: !!industry.trim() },
    { label: "Representante legal", isComplete: !!legalRepName.trim() },
    { label: "Identificación oficial", isComplete: !!documents.legal_rep_id },
    { label: "Poder notarial", isComplete: !!documents.legal_power },
    { label: "Correo corporativo", isComplete: !!corporateEmail.trim() },
    { label: "Teléfono", isComplete: !!contactPhone.trim() },
    { label: "Consentimiento", isComplete: termsAccepted },
  ];

  const completedCount = itemsChecklist.filter((item) => item.isComplete).length;
  const totalCount = itemsChecklist.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);
  const missingCount = totalCount - completedCount;

  const companyDataComplete =
    !!legalName.trim() &&
    isRfcValid &&
    !!fiscalAddress.trim() &&
    !!companyName.trim() &&
    !!industry.trim();

  const contactDataComplete =
    !!legalRepName.trim() && !!corporateEmail.trim() && !!contactPhone.trim();

  const uploadedDocsCount = DOC_ITEMS.filter(({ docType }) =>
    Boolean(documents[docType])
  ).length;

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

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      const res = await saveCompanyVerificationAction(buildPayload(false));

      if (!res.success) {
        throw new Error(res.error);
      }

      toast.success("Avance guardado en borrador", {
        description:
          "Puedes continuar completando tu expediente en cualquier momento.",
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Ocurrió un error al actualizar los datos.";
      toast.error("Error al guardar borrador", {
        description: msg,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitVerification = async () => {
    if (completedCount < totalCount) {
      const missingItems = itemsChecklist
        .filter((item) => !item.isComplete)
        .map((item) => item.label);

      toast.error("Requisitos incompletos", {
        description: `Debes completar los ${totalCount} requisitos. Pendientes: ${missingItems.slice(0, 3).join(", ")}${missingItems.length > 3 ? "..." : ""}`,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await saveCompanyVerificationAction(buildPayload(true));

      if (!res.success) {
        throw new Error(res.error);
      }

      setVerificationStatus("pending");
      toast.success("¡Expediente enviado a revisión!", {
        description:
          "El equipo legal de K'anPro revisará tus documentos corporativos. Te notificaremos una vez validados.",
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

  return (
    <div className="flex flex-col gap-5 w-full pb-12 font-sans">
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
              onClick={handleSubmitVerification}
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
              val === "documentos" ||
              val === "cfdi"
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

            <TabsTrigger
              value="cfdi"
              className="flex-none rounded-none px-1 pb-2.5 pt-1 text-sm cursor-pointer"
            >
              Timbrado CFDI 4.0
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
                    {rfc.trim() !== "" && !isRfcValid && (
                      <p className="text-xs text-destructive">
                        Formato de RFC inválido para{" "}
                        {fiscalRegime === "persona_moral"
                          ? "persona moral (12 caracteres)"
                          : "persona física (13 caracteres)"}
                        .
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

        {/* Tab 4: Facturapi Multi-RFC */}
        {activeTab === "cfdi" && (
          <CompanyPacOnboardingCard
            legalName={legalName}
            companyName={companyName}
            fiscalRegimeCode={fiscalRegimeCode}
            fiscalZip={fiscalZip}
          />
        )}
      </div>

      {/* Revisión y consentimiento plano (sin card, siempre accesible) */}
      <div className="border-t border-border/60 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <Checkbox
            id="verification-terms"
            checked={termsAccepted}
            disabled={isReadOnly}
            onCheckedChange={(checked) => setTermsAccepted(Boolean(checked))}
            className="mt-0.5 sm:mt-0"
          />
          <label
            htmlFor="verification-terms"
            className="text-xs sm:text-sm font-normal text-foreground cursor-pointer select-none"
          >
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
          </label>
        </div>

        <p className="text-xs text-muted-foreground shrink-0">
          {isPendingReview
            ? "Expediente en revisión."
            : isApproved
              ? "Expediente aprobado."
              : missingCount === 0
                ? `Los ${totalCount} requisitos están completos.`
                : `Faltan ${missingCount} requisitos por completar.`}
        </p>
      </div>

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
