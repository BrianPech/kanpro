"use client";

import * as React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  AlertCircle,
  Building2,
  MapPin,
  Phone,
  Globe,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createCompanySchema,
  type CreateCompanyInput,
} from "../../schemas/tenant.schema";
import { createCompanyAction } from "../../actions/tenant-actions";
import { CompanyUsageModeSelector } from "../shared/company-usage-mode-selector";
import { cn } from "@/lib/utils";

const INDUSTRIES = [
  { id: "Hotelería & Turismo", label: "Hotelería y Turismo", icon: "🏨" },
  { id: "Restaurantes & Alimentos", label: "Restaurantes y Bebidas", icon: "🍽️" },
  { id: "Comercio & Retail", label: "Comercio y Retail", icon: "🛍️" },
  { id: "Construcción & Inmobiliaria", label: "Construcción e Inmuebles", icon: "🏗️" },
  { id: "Tecnología & Servicios", label: "Tecnología y TI", icon: "💻" },
  { id: "Logística & Transporte", label: "Logística y Transporte", icon: "🚚" },
  { id: "Salud & Bienestar", label: "Salud y Cuidado", icon: "🏥" },
  { id: "Servicios Generales", label: "Servicios Generales", icon: "🏢" },
  { id: "Otros", label: "Otros", icon: "💼" },
];

const CITIES = [
  "Mérida, Yucatán",
  "Cancún, Quintana Roo",
  "Playa del Carmen, Quintana Roo",
  "Tulum, Quintana Roo",
  "Chetumal, Quintana Roo",
  "Valladolid, Yucatán",
  "Cozumel, Quintana Roo",
  "Bacalar, Quintana Roo",
  "Puerto Morelos, Quintana Roo",
  "Campeche, Campeche",
  "Ciudad del Carmen, Campeche",
  "Progreso, Yucatán",
  "Otra ciudad",
];

const COMPANY_SIZES = [
  { value: "1-10", label: "1 a 10 colaboradores (Microempresa)" },
  { value: "11-50", label: "11 a 50 colaboradores (Pequeña)" },
  { value: "51-200", label: "51 a 200 colaboradores (Mediana)" },
  { value: "201+", label: "Más de 200 colaboradores (Corporativa)" },
];

interface CreateCompanyWizardProps {
  isFirstCompany?: boolean;
}

const WIZARD_STEPS = [
  { id: 1, title: "Identidad" },
  { id: 2, title: "Datos Fiscales (Opcional)" },
  { id: 3, title: "Ubicación" },
  { id: 4, title: "Perfil Público (Opcional)" },
] as const;

export function CreateCompanyWizard({ isFirstCompany = false }: CreateCompanyWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<CreateCompanyInput>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: {
      company_name: "",
      legal_name: "",
      rfc: "",
      industry: "Hotelería & Turismo",
      company_size: "1-10",
      location: "Mérida, Yucatán",
      address_details: "",
      contact_phone: "",
      website_url: "",
      description: "",
      usage_mode: "operativa",
    },
    mode: "onTouched",
  });

  const { register, handleSubmit, formState: { errors }, watch, setValue } = form;

  const currentIndustry = watch("industry");
  const currentLocation = watch("location");
  const currentSize = watch("company_size");
  const currentUsageMode = watch("usage_mode") || "operativa";

  const onSubmit = async (values: CreateCompanyInput) => {
    try {
      setIsSubmitting(true);
      const res = await createCompanyAction(values);

      if (!res.success) {
        toast.error("Error al registrar la empresa", {
          description: res.error,
        });
        return;
      }

      toast.success("¡Organización registrada!", {
        description: `Bienvenido a ${res.data.companyName}. Tu espacio de trabajo está listo.`,
      });

      router.push("/dashboard/company");
      router.refresh();
    } catch (err) {
      console.error("Error creating company:", err);
      toast.error("Ocurrió un error inesperado al dar de alta la empresa.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentStepMeta = WIZARD_STEPS[step - 1];

  return (
    <div className="max-w-2xl mx-auto w-full py-1 sm:py-6 md:py-10">
      <Card className="border-0 shadow-none bg-transparent sm:border sm:border-border/80 sm:shadow-md sm:bg-card">
        <CardHeader className="space-y-2.5 px-0 sm:px-6 pb-4 sm:pb-6 border-b border-border/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
              <Building2 className="size-5 sm:size-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-lg sm:text-2xl font-bold tracking-tight">
                {isFirstCompany ? "Da de alta tu primera Empresa" : "Registrar Nueva Organización"}
              </CardTitle>
              <CardDescription className="hidden sm:block text-sm text-muted-foreground mt-1">
                {isFirstCompany
                  ? "Configura la entidad a nombre de la cual publicarás vacantes y gestionarás talento."
                  : "Crea otra razón social o unidad de negocio para gestionarla desde tu misma cuenta."}
              </CardDescription>
            </div>
          </div>

          {/* Stepper indicator M3 (4 pasos cortos sin scroll en móvil) */}
          <div
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={4}
            aria-label="Progreso de registro de empresa"
            className="flex items-center gap-1.5 pt-1"
          >
            {WIZARD_STEPS.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "flex-1 h-1.5 rounded-full transition-all",
                  step >= s.id ? "bg-primary" : "bg-muted"
                )}
              />
            ))}
          </div>
          <p className="text-xs font-semibold text-foreground">
            Paso {step} de 4 · {currentStepMeta.title}
          </p>
        </CardHeader>

        <CardContent className="px-0 sm:px-6 pt-5">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* PASO 1: Identidad (3 campos) */}
            {step === 1 && (
              <div className="space-y-4 animate-in fade-in-50 duration-200">
                <div className="space-y-1.5">
                  <Label htmlFor="company_name" className="text-sm font-semibold">
                    Nombre Comercial <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Building2
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <Input
                      id="company_name"
                      enterKeyHint="next"
                      placeholder="Ej. Hotel Gran Península"
                      aria-invalid={Boolean(errors.company_name)}
                      aria-describedby={errors.company_name ? "company_name-err" : undefined}
                      className="h-14 pl-10 pr-4 text-base sm:text-sm rounded-[8px] bg-card"
                      {...register("company_name")}
                    />
                  </div>
                  {errors.company_name && (
                    <p
                      id="company_name-err"
                      role="alert"
                      className="flex items-start gap-1.5 text-[13px] font-medium text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errors.company_name.message}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">
                    Giro / Industria Principal <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={currentIndustry}
                    onValueChange={(val) => {
                      if (val) setValue("industry", val, { shouldValidate: true });
                    }}
                  >
                    <SelectTrigger className="w-full min-h-12 data-[size=default]:h-12 px-3.5 text-base sm:text-sm rounded-[8px] bg-card">
                      <SelectValue placeholder="Selecciona una industria" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDUSTRIES.map((ind) => (
                        <SelectItem key={ind.id} value={ind.id} className="min-h-11">
                          <span className="mr-2">{ind.icon}</span>
                          {ind.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.industry && (
                    <p
                      role="alert"
                      className="flex items-start gap-1.5 text-[13px] font-medium text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errors.industry.message}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">Tamaño de la Plantilla</Label>
                  <Select
                    value={currentSize}
                    onValueChange={(val) => {
                      if (val) setValue("company_size", val);
                    }}
                  >
                    <SelectTrigger className="w-full min-h-12 data-[size=default]:h-12 px-3.5 text-base sm:text-sm rounded-[8px] bg-card">
                      <SelectValue placeholder="Selecciona rango" />
                    </SelectTrigger>
                    <SelectContent>
                      {COMPANY_SIZES.map((s) => (
                        <SelectItem key={s.value} value={s.value} className="min-h-11">
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <CompanyUsageModeSelector
                  value={currentUsageMode}
                  onChange={(nextMode) =>
                    setValue("usage_mode", nextMode, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />

                <div className="pt-2 flex justify-end">
                  <Button
                    type="button"
                    onClick={async () => {
                      const valid = await form.trigger(["company_name", "industry"]);
                      if (valid) setStep(2);
                    }}
                    className="w-full sm:w-auto h-12 px-6 gap-2 text-[15px] font-semibold rounded-[8px] cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {/* PASO 2: Datos Fiscales y Contacto (Opcional — 3 campos) */}
            {step === 2 && (
              <div className="space-y-4 animate-in fade-in-50 duration-200">
                <div className="space-y-1.5">
                  <Label htmlFor="legal_name" className="text-sm font-semibold">
                    Razón Social (Opcional)
                  </Label>
                  <Input
                    id="legal_name"
                    enterKeyHint="next"
                    placeholder="Ej. Operadora Hotelera S.A. de C.V."
                    aria-invalid={Boolean(errors.legal_name)}
                    aria-describedby={errors.legal_name ? "legal_name-err" : undefined}
                    className="h-14 px-4 text-base sm:text-sm rounded-[8px] bg-card"
                    {...register("legal_name")}
                  />
                  {errors.legal_name && (
                    <p
                      id="legal_name-err"
                      role="alert"
                      className="flex items-start gap-1.5 text-[13px] font-medium text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errors.legal_name.message}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rfc" className="text-sm font-semibold">
                    RFC (Opcional)
                  </Label>
                  <Input
                    id="rfc"
                    enterKeyHint="next"
                    autoCapitalize="characters"
                    placeholder="XAXX010101000"
                    maxLength={13}
                    aria-invalid={Boolean(errors.rfc)}
                    aria-describedby={errors.rfc ? "rfc-err" : undefined}
                    className="h-14 px-4 text-base sm:text-sm rounded-[8px] bg-card uppercase font-mono"
                    {...register("rfc")}
                  />
                  {errors.rfc && (
                    <p
                      id="rfc-err"
                      role="alert"
                      className="flex items-start gap-1.5 text-[13px] font-medium text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errors.rfc.message}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact_phone" className="text-sm font-semibold">
                    Teléfono de Contacto / RRHH (Opcional)
                  </Label>
                  <div className="relative">
                    <Phone
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <Input
                      id="contact_phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      placeholder="Ej. 999 123 4567"
                      aria-invalid={Boolean(errors.contact_phone)}
                      aria-describedby={errors.contact_phone ? "contact_phone-err" : undefined}
                      className="h-14 pl-10 pr-4 text-base sm:text-sm rounded-[8px] bg-card"
                      {...register("contact_phone")}
                    />
                  </div>
                  {errors.contact_phone && (
                    <p
                      id="contact_phone-err"
                      role="alert"
                      className="flex items-start gap-1.5 text-[13px] font-medium text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errors.contact_phone.message}</span>
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="w-full sm:w-auto h-12 px-5 gap-2 rounded-[8px] cursor-pointer"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    <span>Atrás</span>
                  </Button>
                  <Button
                    type="button"
                    onClick={async () => {
                      const valid = await form.trigger(["legal_name", "rfc", "contact_phone"]);
                      if (valid) setStep(3);
                    }}
                    className="w-full sm:w-auto h-12 px-6 gap-2 text-[15px] font-semibold rounded-[8px] cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {/* PASO 3: Ubicación (2 campos) */}
            {step === 3 && (
              <div className="space-y-4 animate-in fade-in-50 duration-200">
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">
                    Ubicación Principal / Ciudad <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={currentLocation}
                    onValueChange={(val) => {
                      if (val) setValue("location", val, { shouldValidate: true });
                    }}
                  >
                    <SelectTrigger className="w-full min-h-12 data-[size=default]:h-12 px-3.5 text-base sm:text-sm rounded-[8px] bg-card">
                      <SelectValue placeholder="Selecciona ciudad" />
                    </SelectTrigger>
                    <SelectContent>
                      {CITIES.map((c) => (
                        <SelectItem key={c} value={c} className="min-h-11">
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="address_details" className="text-sm font-semibold">
                    Dirección o Referencia (Opcional)
                  </Label>
                  <div className="relative">
                    <MapPin
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <Input
                      id="address_details"
                      enterKeyHint="next"
                      placeholder="Calle, Número, Colonia, C.P."
                      className="h-14 pl-10 pr-4 text-base sm:text-sm rounded-[8px] bg-card"
                      {...register("address_details")}
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(2)}
                    className="w-full sm:w-auto h-12 px-5 gap-2 rounded-[8px] cursor-pointer"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    <span>Atrás</span>
                  </Button>
                  <Button
                    type="button"
                    onClick={async () => {
                      const valid = await form.trigger(["location", "address_details"]);
                      if (valid) setStep(4);
                    }}
                    className="w-full sm:w-auto h-12 px-6 gap-2 text-[15px] font-semibold rounded-[8px] cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {/* PASO 4: Perfil Público (Opcional — 2 campos) */}
            {step === 4 && (
              <div className="space-y-4 animate-in fade-in-50 duration-200">
                <div className="space-y-1.5">
                  <Label htmlFor="website_url" className="text-sm font-semibold">
                    Sitio Web o Red Social (Opcional)
                  </Label>
                  <div className="relative">
                    <Globe
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <Input
                      id="website_url"
                      type="url"
                      inputMode="url"
                      enterKeyHint="next"
                      placeholder="https://tuempresa.com"
                      aria-invalid={Boolean(errors.website_url)}
                      aria-describedby={errors.website_url ? "website_url-err" : undefined}
                      className="h-14 pl-10 pr-4 text-base sm:text-sm rounded-[8px] bg-card"
                      {...register("website_url")}
                    />
                  </div>
                  {errors.website_url && (
                    <p
                      id="website_url-err"
                      role="alert"
                      className="flex items-start gap-1.5 text-[13px] font-medium text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errors.website_url.message}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="description" className="text-sm font-semibold">
                    Breve Descripción de la Empresa (Opcional)
                  </Label>
                  <Textarea
                    id="description"
                    placeholder="Cuéntanos un poco sobre qué hace la empresa y tu ambiente laboral..."
                    rows={3}
                    className="min-h-[96px] p-3.5 text-base sm:text-sm rounded-[8px] bg-card"
                    {...register("description")}
                  />
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(3)}
                    disabled={isSubmitting}
                    className="w-full sm:w-auto h-12 px-5 gap-2 rounded-[8px] cursor-pointer"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    <span>Atrás</span>
                  </Button>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto h-12 px-6 gap-2 text-[15px] font-semibold rounded-[8px] cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="size-4" aria-hidden="true" />
                        <span>Completar y Activar Empresa</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
