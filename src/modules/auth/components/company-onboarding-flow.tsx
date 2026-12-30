"use client";

import React, { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft02Icon,
  Building03Icon,
  Gps01Icon,
  Location01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { AlertCircle, CheckCircle2, ChevronLeft, Circle, Loader2, Search, X } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Onboarding } from "@/components/ui/onboarding";
import { PhoneNumberInput } from "@/components/shared/phone-number-input";
import {
  updateOwnerNameSchema,
  type UpdateOwnerNameInput,
} from "@/modules/company/schemas/tenant.schema";
import {
  createCompanyAction,
  updateOwnerPersonalNameAction,
} from "@/modules/company/actions/tenant-actions";
import { CompanyUsageModeSelector } from "@/modules/company/components/shared/company-usage-mode-selector";
import {
  companyOnboardingWorkspaceSchema,
  type CompanyOnboardingWorkspaceValues,
} from "../schemas/onboarding.schema";

const OnboardingLeafletMap = dynamic(
  () =>
    import("./onboarding-leaflet-map").then((mod) => mod.OnboardingLeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[176px] sm:h-[218px] w-full rounded-[12px] border border-border bg-muted/50 flex items-center justify-center text-xs text-muted-foreground">
        Cargando mapa...
      </div>
    ),
  }
);

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    road?: string;
    house_number?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
  };
}

function formatLocationLabels(
  address: NominatimResult["address"],
  fallbackDisplay: string
): { summary: string; detail: string } {
  const city =
    address?.city ||
    address?.town ||
    address?.village ||
    address?.suburb ||
    "";
  const state = address?.state || "";
  const street = [address?.road, address?.house_number]
    .filter(Boolean)
    .join(" ");
  const colony = address?.suburb || address?.neighbourhood || "";

  const summary =
    [city, state].filter(Boolean).join(", ") ||
    fallbackDisplay.split(",").slice(0, 2).join(",").trim();
  const detail =
    [street, colony, city].filter(Boolean).join(", ") || fallbackDisplay;

  return { summary, detail };
}

interface CompanyOnboardingFlowProps {
  initialStep?: 1 | 2;
  initialFullName?: string;
  initialWhatsapp?: string;
}

export function CompanyOnboardingFlow({
  initialStep = 1,
  initialFullName = "",
  initialWhatsapp = "",
}: CompanyOnboardingFlowProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<number>(initialStep);
  const [isSavingName, setIsSavingName] = useState(false);
  const [isCreatingCompany, setIsCreatingCompany] = useState(false);

  const [coordinates, setCoordinates] = useState<[number, number] | null>(null);
  const [addressDetail, setAddressDetail] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);

  const ownerForm = useForm<UpdateOwnerNameInput>({
    resolver: zodResolver(updateOwnerNameSchema),
    defaultValues: {
      fullName: initialFullName,
      whatsappNumber: initialWhatsapp,
    },
    mode: "onTouched",
  });
  const ownerWhatsappValue = ownerForm.watch("whatsappNumber") || "";

  const companyForm = useForm<CompanyOnboardingWorkspaceValues>({
    resolver: zodResolver(companyOnboardingWorkspaceSchema),
    defaultValues: {
      company_name: "",
      location: "",
      usage_mode: "operativa",
      leave_approval_mode: "single_step",
    },
    mode: "onChange",
  });

  const companyNameValue = companyForm.watch("company_name");
  const locationValue = companyForm.watch("location");
  const usageModeValue = companyForm.watch("usage_mode") || "operativa";

  const applyCoordinates = useCallback(
    async (lat: number, lng: number) => {
      setCoordinates([lat, lng]);
      const fallbackCoords = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      companyForm.setValue("location", fallbackCoords, {
        shouldValidate: true,
      });
      setAddressDetail("Obteniendo dirección...");

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es`
        );
        if (!res.ok) throw new Error("Reverse geocoding failed");
        const data: NominatimResult = await res.json();
        const { summary, detail } = formatLocationLabels(
          data.address,
          data.display_name || fallbackCoords
        );
        companyForm.setValue("location", summary, { shouldValidate: true });
        setAddressDetail(detail);
      } catch {
        setAddressDetail(`Coordenadas: ${fallbackCoords}`);
      }
    },
    [companyForm]
  );

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Tu navegador no soporta geolocalización");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        void applyCoordinates(
          position.coords.latitude,
          position.coords.longitude
        );
      },
      () => {
        setIsLocating(false);
        toast.error("No se pudo obtener tu ubicación", {
          description:
            "Verifica los permisos de ubicación o busca la dirección manualmente.",
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSearchAddress = async () => {
    const query = searchQuery.trim();
    if (query.length < 3) return;

    try {
      setIsSearching(true);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=mx&accept-language=es&q=${encodeURIComponent(
          query
        )}`
      );
      if (!res.ok) throw new Error("Search failed");
      const results: NominatimResult[] = await res.json();
      setSearchResults(results);
      if (results.length === 0) {
        toast.info("No se encontraron direcciones para esa búsqueda");
      }
    } catch {
      toast.error("Error al buscar la dirección");
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (item: NominatimResult) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    const { summary, detail } = formatLocationLabels(
      item.address,
      item.display_name
    );

    setCoordinates([lat, lng]);
    companyForm.setValue("location", summary, { shouldValidate: true });
    setAddressDetail(detail);
    setSearchResults([]);
  };

  const onOwnerSubmit: SubmitHandler<UpdateOwnerNameInput> = async (data) => {
    try {
      setIsSavingName(true);
      const res = await updateOwnerPersonalNameAction({
        fullName: data.fullName,
        whatsappNumber: data.whatsappNumber || "",
      });

      if (!res.success) {
        toast.error("No se pudo guardar tus datos", {
          description: res.error,
        });
        return;
      }

      setCurrentStep(2);
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "Ocurrió un error al guardar tus datos.";
      toast.error("Error en onboarding", { description: msg });
    } finally {
      setIsSavingName(false);
    }
  };

  const onCompanySubmit: SubmitHandler<
    CompanyOnboardingWorkspaceValues
  > = async (data) => {
    try {
      setIsCreatingCompany(true);
      const res = await createCompanyAction({
        company_name: data.company_name,
        location: data.location,
        address_details: addressDetail || undefined,
        industry: "General",
        usage_mode: data.usage_mode || "operativa",
        leave_approval_mode: data.leave_approval_mode || "single_step",
      });

      if (!res.success) {
        toast.error("No se pudo registrar la empresa", {
          description: res.error,
        });
        return;
      }

      toast.success("¡Grupo de trabajo creado!", {
        description: `Bienvenido a ${res.data.companyName}.`,
      });

      router.push("/dashboard/company");
      router.refresh();
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "Ocurrió un error al registrar tu empresa.";
      toast.error("Error al crear empresa", { description: msg });
    } finally {
      setIsCreatingCompany(false);
    }
  };

  const canProceedCompanyInfo = companyNameValue.trim().length >= 2;
  const canSubmitCompany =
    canProceedCompanyInfo && locationValue.trim().length >= 3;

  const handleContinueToLocation = async () => {
    const valid = await companyForm.trigger("company_name");
    if (valid) setCurrentStep(3);
  };

  return (
    <Onboarding
      totalSteps={3}
      value={currentStep}
      onValueChange={setCurrentStep}
      className="w-full border-0 bg-transparent rounded-none p-0 shadow-none"
    >
      {/* ── PASO 2 DE 4: Nombre del Dueño y WhatsApp ── */}
      <Onboarding.Step step={1}>
        <form
          onSubmit={ownerForm.handleSubmit(onOwnerSubmit)}
          className="w-full max-w-[432px] mx-auto min-h-[calc(100dvh-6rem)] sm:min-h-0 flex flex-col justify-between gap-6"
          noValidate
        >
          <div className="flex flex-col gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Paso 2 de 4</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={50}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Paso 2 de 4"
                className="w-full h-1.5 rounded-full bg-muted overflow-hidden"
              >
                <div className="h-full w-2/4 rounded-full bg-primary transition-all" />
              </div>
            </div>

            <div className="flex flex-col items-start text-left">
              <h1 className="text-[26px] sm:text-[30px] font-semibold leading-tight tracking-[-0.6px] text-foreground">
                Datos del dueño
              </h1>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="fullName"
                  className="text-[14px] font-semibold leading-[20px] text-foreground"
                >
                  Nombre completo del dueño
                </Label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center"
                  >
                    <HugeiconsIcon icon={UserIcon} size={18} strokeWidth={1.75} />
                  </span>
                  <Input
                    id="fullName"
                    type="text"
                    enterKeyHint="next"
                    placeholder="Ej. Mariana Ruiz"
                    autoComplete="name"
                    disabled={isSavingName}
                    aria-invalid={Boolean(ownerForm.formState.errors.fullName)}
                    aria-describedby={
                      ownerForm.formState.errors.fullName?.message
                        ? "fullName-error"
                        : undefined
                    }
                    className="h-[52px] rounded-[10px] border-input bg-card pl-11 pr-3.5 text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                    {...ownerForm.register("fullName")}
                  />
                </div>
                {ownerForm.formState.errors.fullName?.message && (
                  <p
                    id="fullName-error"
                    role="alert"
                    className="flex items-start gap-1.5 text-xs font-medium text-destructive"
                  >
                    <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{ownerForm.formState.errors.fullName.message}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="ownerWhatsapp"
                  className="text-[14px] font-semibold leading-[20px] text-foreground"
                >
                  WhatsApp
                </Label>
                <PhoneNumberInput
                  id="ownerWhatsapp"
                  value={ownerWhatsappValue}
                  disabled={isSavingName}
                  invalid={Boolean(ownerForm.formState.errors.whatsappNumber)}
                  ariaDescribedBy={
                    ownerForm.formState.errors.whatsappNumber?.message
                      ? "ownerWhatsapp-error"
                      : "ownerWhatsapp-help"
                  }
                  onChange={(val) =>
                    ownerForm.setValue("whatsappNumber", val, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
                {ownerForm.formState.errors.whatsappNumber?.message ? (
                  <p
                    id="ownerWhatsapp-error"
                    role="alert"
                    className="flex items-start gap-1.5 text-xs font-medium text-destructive"
                  >
                    <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{ownerForm.formState.errors.whatsappNumber.message}</span>
                  </p>
                ) : (
                  <p
                    id="ownerWhatsapp-help"
                    className="text-xs leading-4 text-muted-foreground"
                  >
                    Opcional. Úsalo para avisos importantes de tu cuenta.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="pb-[env(safe-area-inset-bottom,0px)]">
            <Button
              type="submit"
              disabled={isSavingName}
              className="w-full h-12 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary-hover text-[15px] font-semibold leading-[20px] cursor-pointer gap-2 transition-colors"
            >
              {isSavingName ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Guardando…</span>
                </>
              ) : (
                <span>Continuar</span>
              )}
            </Button>
          </div>
        </form>
      </Onboarding.Step>

      {/* ── PASO 3 DE 4: Tu empresa y modo de uso ── */}
      <Onboarding.Step step={2}>
        <div className="w-full max-w-[480px] mx-auto min-h-[calc(100dvh-6rem)] sm:min-h-0 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  aria-label="Volver al paso anterior"
                  className="-ml-2 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-foreground/80 hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <HugeiconsIcon
                    icon={ArrowLeft02Icon}
                    size={20}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </button>
                <span className="text-xs font-medium text-muted-foreground">
                  Paso 3 de 4
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={75}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Paso 3 de 4"
                className="w-full h-1.5 rounded-full bg-muted overflow-hidden"
              >
                <div className="h-full w-3/4 rounded-full bg-primary transition-all" />
              </div>
            </div>

            <div className="flex flex-col items-start text-left">
              <h1 className="text-[26px] sm:text-[30px] font-semibold leading-tight tracking-[-0.6px] text-foreground">
                Tu empresa
              </h1>
            </div>

            <div className="w-full flex flex-col gap-5">
              {/* Nombre de la empresa */}
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="company_name"
                  className="text-[14px] font-semibold leading-[20px] text-foreground"
                >
                  Nombre
                </Label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center"
                  >
                    <HugeiconsIcon
                      icon={Building03Icon}
                      size={18}
                      strokeWidth={1.75}
                    />
                  </span>
                  <Input
                    id="company_name"
                    type="text"
                    enterKeyHint="next"
                    placeholder="Ej. Hotel Tierra Maya"
                    aria-invalid={Boolean(companyForm.formState.errors.company_name)}
                    aria-describedby={
                      companyForm.formState.errors.company_name?.message
                        ? "company_name-error"
                        : undefined
                    }
                    className="h-[52px] rounded-[10px] border-input bg-card pl-11 pr-3.5 text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                    {...companyForm.register("company_name")}
                  />
                </div>
                {companyForm.formState.errors.company_name?.message && (
                  <p
                    id="company_name-error"
                    role="alert"
                    className="flex items-start gap-1.5 text-xs font-medium text-destructive"
                  >
                    <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{companyForm.formState.errors.company_name.message}</span>
                  </p>
                )}
              </div>

              {/* Modo de uso de la plataforma: Operativa vs Laboral */}
              <CompanyUsageModeSelector
                value={usageModeValue}
                onChange={(nextMode) =>
                  companyForm.setValue("usage_mode", nextMode, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              />

              {/* Regla inicial: flujo de aprobación de vacaciones (solo en modo Laboral) */}
              {usageModeValue === "laboral" && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <Label className="text-[14px] font-semibold leading-[20px] text-foreground">
                      Aprobación de vacaciones
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      Puedes cambiarlo después en Reglas
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Aprobación de vacaciones"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  >
                    {[
                      {
                        value: "single_step" as const,
                        title: "1 paso (RH directo)",
                        desc: "Recomendado: aprobación inmediata por RH.",
                      },
                      {
                        value: "two_step" as const,
                        title: "2 pasos (Líder → RH)",
                        desc: "Requiere Vo.Bo. previo del líder de área.",
                      },
                    ].map((opt) => {
                      const selected =
                        (companyForm.watch("leave_approval_mode") || "single_step") ===
                        opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() =>
                            companyForm.setValue("leave_approval_mode", opt.value, {
                              shouldDirty: true,
                            })
                          }
                          className={
                            selected
                              ? "min-h-14 flex items-start gap-3 text-left rounded-[12px] border-2 border-primary bg-primary/5 p-3.5 cursor-pointer transition-colors"
                              : "min-h-14 flex items-start gap-3 text-left rounded-[12px] border border-border bg-card p-3.5 hover:border-border/80 cursor-pointer transition-colors"
                          }
                        >
                          {selected ? (
                            <CheckCircle2
                              className="size-5 text-primary shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              className="size-5 text-muted-foreground shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold leading-[20px] text-foreground">
                              {opt.title}
                            </div>
                            <div className="text-xs leading-[16px] text-muted-foreground mt-0.5">
                              {opt.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pb-[env(safe-area-inset-bottom,0px)]">
            <Button
              type="button"
              onClick={() => void handleContinueToLocation()}
              disabled={!canProceedCompanyInfo}
              className={
                canProceedCompanyInfo
                  ? "w-full h-12 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary-hover text-[15px] font-semibold leading-[20px] cursor-pointer gap-2 transition-colors"
                  : "w-full h-12 rounded-[10px] border border-border bg-muted text-foreground/60 text-[15px] font-semibold leading-[20px] opacity-100"
              }
            >
              <span>Continuar</span>
            </Button>
          </div>
        </div>
      </Onboarding.Step>

      {/* ── PASO 3: Ubicación de la empresa (Mapa pantalla completa en móvil) ── */}
      <Onboarding.Step step={3}>
        <form
          onSubmit={companyForm.handleSubmit(onCompanySubmit)}
          noValidate
          className="fixed inset-0 z-40 h-dvh w-screen overflow-hidden bg-background sm:relative sm:inset-auto sm:z-0 sm:mx-auto sm:h-[min(520px,calc(100dvh-220px))] sm:w-full sm:max-w-[680px] sm:rounded-2xl sm:border sm:border-border sm:shadow-md"
        >
          {/* Mapa a pantalla completa */}
          <OnboardingLeafletMap
            coordinates={coordinates}
            onSelectCoordinates={(lat, lng) => {
              void applyCoordinates(lat, lng);
            }}
            showZoomControl={false}
            className="size-full h-full sm:h-full rounded-none border-0"
          />

          {/* Barra superior flotante M3: progreso + volver + buscador */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4 sm:pt-4">
            {/* Progreso lineal M3 */}
            <div
              role="progressbar"
              aria-valuenow={100}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Paso 4 de 4: Ubicación de tu empresa"
              className="mx-auto w-full max-w-[200px] h-1 rounded-full bg-background/70 backdrop-blur-sm overflow-hidden shadow-xs"
            >
              <div className="h-full w-full rounded-full bg-primary" />
            </div>

            {/* M3 Search Bar flotante */}
            <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md p-1 shadow-lg">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                aria-label="Volver al paso anterior"
                className="size-12 shrink-0 inline-flex items-center justify-center rounded-xl text-foreground hover:bg-muted/70 transition-colors cursor-pointer"
              >
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>

              <Input
                type="text"
                enterKeyHint="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSearchAddress();
                  }
                }}
                placeholder="Buscar dirección de tu empresa..."
                aria-label="Buscar dirección de tu empresa"
                className="h-12 flex-1 border-0 bg-transparent px-2 text-[16px] sm:text-sm shadow-none focus-visible:ring-0"
              />

              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                  }}
                  aria-label="Limpiar búsqueda"
                  className="size-12 shrink-0 inline-flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors cursor-pointer"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleSearchAddress()}
                disabled={isSearching || searchQuery.trim().length < 3}
                aria-label="Buscar dirección"
                className="size-12 shrink-0 inline-flex items-center justify-center rounded-xl bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-40 transition-colors cursor-pointer"
              >
                {isSearching ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Resultados flotantes de dirección */}
            {searchResults.length > 0 && (
              <ul className="pointer-events-auto max-h-[40dvh] overflow-y-auto divide-y divide-border rounded-2xl border border-border bg-card/98 backdrop-blur-md shadow-xl">
                {searchResults.map((item) => (
                  <li key={item.place_id}>
                    <button
                      type="button"
                      onClick={() => handleSelectSearchResult(item)}
                      className="w-full min-h-12 flex items-start gap-2.5 text-left px-4 py-3 text-sm leading-5 text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                    >
                      <HugeiconsIcon
                        icon={Location01Icon}
                        size={18}
                        strokeWidth={1.75}
                        className="text-link shrink-0 mt-0.5"
                      />
                      <span className="line-clamp-2">{item.display_name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Zona inferior flotante: FAB de GPS + Bottom Sheet M3 */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col">
            {/* FAB GPS a la derecha en zona del pulgar */}
            <div className="flex justify-end px-4 pb-3">
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={isLocating}
                aria-label="Usar mi ubicación actual"
                className="pointer-events-auto inline-flex items-center gap-2 min-h-12 px-4 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md text-sm font-semibold text-foreground shadow-lg hover:bg-muted/80 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
              >
                {isLocating ? (
                  <Loader2 className="size-5 animate-spin text-link" aria-hidden="true" />
                ) : (
                  <HugeiconsIcon
                    icon={Gps01Icon}
                    size={20}
                    strokeWidth={1.85}
                    className="text-link shrink-0"
                  />
                )}
                <span>{isLocating ? "Ubicando..." : "Mi ubicación"}</span>
              </button>
            </div>

            {/* Bottom Sheet anclado */}
            <div className="pointer-events-auto rounded-t-3xl border-t border-border bg-card/95 backdrop-blur-md px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_28px_rgba(0,0,0,0.12)] sm:px-5 sm:pb-5">
              <div
                aria-hidden="true"
                className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-muted-foreground/30 sm:hidden"
              />

              <div className="flex items-start gap-3 mb-3">
                <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <HugeiconsIcon
                    icon={Location01Icon}
                    size={20}
                    strokeWidth={1.85}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-link">
                    Paso 4 de 4 · Ubicación de tu empresa
                  </p>
                  <p className="text-[15px] font-semibold leading-[20px] text-foreground truncate mt-0.5">
                    {locationValue || "Toca el mapa para colocar el pin"}
                  </p>
                  <p className="text-xs leading-[16px] text-muted-foreground truncate mt-0.5">
                    {addressDetail ||
                      "Usa el buscador arriba o el botón Mi ubicación."}
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                disabled={!canSubmitCompany || isCreatingCompany}
                className={
                  canSubmitCompany
                    ? "w-full h-12 rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover text-[15px] font-semibold leading-[20px] cursor-pointer gap-2 transition-colors"
                    : "w-full h-12 rounded-xl bg-muted text-muted-foreground text-[15px] font-semibold leading-[20px] opacity-100"
                }
              >
                {isCreatingCompany ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Creando empresa...</span>
                  </>
                ) : (
                  <span>Confirmar ubicación y entrar</span>
                )}
              </Button>
            </div>
          </div>
        </form>
      </Onboarding.Step>
    </Onboarding>
  );
}
