"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useWatch } from "react-hook-form";
import {
  Building2,
  MapPin,
  Loader2,
  Image as ImageIcon,
  Upload,
  RotateCcw,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCompanyProfileForm } from "../hooks/use-company-profile-form";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { optimizeImageForStorage } from "@/lib/storage/optimize-upload";
import { GEO_CONFIG, cleanCityName, findNearestCityAndZone } from "@/config/geo";

const OnboardingLeafletMap = dynamic(
  () =>
    import("@/modules/auth/components/onboarding-leaflet-map").then(
      (mod) => mod.OnboardingLeafletMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[220px] w-full rounded-lg border border-border bg-muted/50 flex flex-col items-center justify-center gap-2 text-muted-foreground animate-pulse">
        <MapPin aria-hidden="true" className="size-5 text-primary/60" />
        <span className="text-xs font-medium">Cargando mapa interactivo...</span>
      </div>
    ),
  }
);

export interface InitialProfile {
  company_name?: string | null;
  legal_name?: string | null;
  industry?: string | null;
  website_or_linkedin?: string | null;
  website?: string | null;
  location?: string | null;
  logo_url?: string | null;
  avatar_url?: string | null;
  description?: string | null;
  phone?: string | null;
  contact_phone?: string | null;
  whatsapp_number?: string | null;
  company_size?: string | null;
  fiscal_regime?: "persona_moral" | "persona_fisica" | string | null;
  entity_type?: string | null;
  rfc?: string | null;
  is_validated?: boolean | null;
  is_verified?: boolean | null;
  verification_status?: "pending" | "approved" | "rejected" | "unsubmitted" | string | null;
  banner_url?: string | null;
  instagram_url?: string | null;
  facebook_url?: string | null;
  address_details?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  operation_hours?: string | null;
}

const CITIES_LIST = [
  "Mérida, Yucatán",
  "Cancún, Quintana Roo",
  "Playa del Carmen, Quintana Roo",
  "Tulum, Quintana Roo",
  "Chetumal, Quintana Roo",
  "Valladolid, Yucatán",
  "Cozumel, Quintana Roo",
  "Bacalar, Quintana Roo",
  "Puerto Morelos, Quintana Roo",
  "Felipe Carrillo Puerto, Quintana Roo",
  "Campeche, Campeche",
  "Ciudad del Carmen, Campeche",
  "Progreso, Yucatán",
  "Otra ciudad del Sureste",
];

const COMPANY_SIZE_LABELS: Record<string, string> = {
  "1-10": "1 - 10 empleados",
  "11-50": "11 - 50 empleados",
  "51-200": "51 - 200 empleados",
  "201-500": "201 - 500 empleados",
  "500+": "Más de 500 empleados",
};

const INDUSTRY_LABELS: Record<string, string> = {
  "Restaurantes / Hotelería": "Restaurantes / Hotelería / Turismo",
  Comercial: "Comercio & Ventas al por Menor",
  Tecnología: "Tecnología & Software",
  Salud: "Salud & Bienestar",
  Finanzas: "Finanzas & Contabilidad",
  Educación: "Educación & Capacitación",
  Administración: "Administración & Operaciones",
  Diseño: "Diseño & Medios",
  Marketing: "Marketing & Publicidad",
  Otro: "Otro Sector",
};

const CONTROL_CLASS =
  "min-h-12 sm:min-h-9 data-[size=default]:h-12 sm:data-[size=default]:h-9 h-12 sm:h-9 w-full rounded-lg border-input bg-background px-3.5 sm:px-3 text-base sm:text-sm font-normal shadow-none";

const LABEL_CLASS = "text-xs font-medium text-foreground";

export function CompanyProfileForm({
  initialProfile,
  userId,
  companyId,
}: {
  initialProfile: InitialProfile;
  userId: string;
  companyId?: string;
}) {
  const activeCompanyId = companyId || userId;
  const { form, isSaving, onSubmit, handleReset } = useCompanyProfileForm(
    initialProfile,
    activeCompanyId
  );

  const {
    register,
    control,
    setValue,
    formState: { errors, isDirty },
  } = form;

  const [
    logoUrl,
    bannerUrl,
    descriptionValue,
    companyName,
    location,
    industry,
    companySize,
    watchedLat,
    watchedLng,
  ] = useWatch({
    control,
    name: [
      "logo_url",
      "banner_url",
      "description",
      "company_name",
      "location",
      "industry",
      "company_size",
      "latitude",
      "longitude",
    ],
  });

  const description = descriptionValue || "";
  const [isUploadingLogo, setIsUploadingLogo] = React.useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = React.useState(false);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    if (rawFile.size > 5 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", {
        description: "El logotipo no debe superar los 5 MB.",
      });
      return;
    }

    if (
      !["image/jpeg", "image/png", "image/webp", "image/svg+xml"].includes(
        rawFile.type
      )
    ) {
      toast.error("Formato no compatible", {
        description: "Usa un archivo JPG, PNG, WEBP o SVG.",
      });
      return;
    }

    setIsUploadingLogo(true);

    try {
      const { file: optimizedFile, previewUrl } = await optimizeImageForStorage(
        rawFile,
        {
          maxWidth: 400,
          maxHeight: 400,
          quality: 0.82,
        }
      );
      setValue("logo_url", previewUrl, { shouldDirty: true });

      const supabase = createClient();
      const fileExt =
        optimizedFile.name.split(".").pop()?.toLowerCase() || "webp";
      const filePath = `${activeCompanyId}/logo.${fileExt}`;

      const { error: uploadErr } = await supabase.storage
        .from("company_assets")
        .upload(filePath, optimizedFile, {
          upsert: true,
          contentType: optimizedFile.type,
          cacheControl: "31536000",
        });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from("company_assets")
        .getPublicUrl(filePath);

      if (urlData?.publicUrl) {
        setValue("logo_url", `${urlData.publicUrl}?v=${Date.now()}`, {
          shouldValidate: true,
          shouldDirty: true,
        });
        toast.success("Logotipo actualizado", {
          description: "Recuerda guardar el perfil para confirmar los cambios.",
        });
      }
    } catch (err: unknown) {
      console.error("Error uploading logo:", err);
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo subir la imagen a la nube.";
      toast.error("Error al subir logotipo", {
        description: msg,
      });
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleBannerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    if (rawFile.size > 8 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", {
        description: "La portada no debe superar los 8 MB.",
      });
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(rawFile.type)) {
      toast.error("Formato no compatible", {
        description: "Usa un archivo JPG, PNG o WEBP.",
      });
      return;
    }

    setIsUploadingBanner(true);

    try {
      const { file: optimizedFile, previewUrl } = await optimizeImageForStorage(
        rawFile,
        {
          maxWidth: 1280,
          maxHeight: 480,
          quality: 0.82,
        }
      );
      setValue("banner_url", previewUrl, { shouldDirty: true });

      const supabase = createClient();
      const fileExt =
        optimizedFile.name.split(".").pop()?.toLowerCase() || "webp";
      const filePath = `${activeCompanyId}/banner.${fileExt}`;

      const { error: uploadErr } = await supabase.storage
        .from("company_assets")
        .upload(filePath, optimizedFile, {
          upsert: true,
          contentType: optimizedFile.type,
          cacheControl: "31536000",
        });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from("company_assets")
        .getPublicUrl(filePath);

      if (urlData?.publicUrl) {
        setValue("banner_url", `${urlData.publicUrl}?v=${Date.now()}`, {
          shouldValidate: true,
          shouldDirty: true,
        });
        toast.success("Portada actualizada", {
          description: "Recuerda guardar el perfil para confirmar los cambios.",
        });
      }
    } catch (err: unknown) {
      console.error("Error uploading banner:", err);
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo subir la imagen a la nube.";
      toast.error("Error al subir portada", {
        description: msg,
      });
    } finally {
      setIsUploadingBanner(false);
    }
  };

  const charCount = description.length;
  const isWarningCount = charCount >= 280;
  const isVerified = Boolean(
    initialProfile?.is_validated ||
      initialProfile?.is_verified ||
      initialProfile?.verification_status === "approved"
  );

  const resolvedCity = React.useMemo(() => {
    const raw = (location || "").trim();
    if (!raw) return "Mérida, Yucatán";
    const exact = CITIES_LIST.find(
      (c) => c.toLowerCase() === raw.toLowerCase()
    );
    if (exact) return exact;
    const cleaned = cleanCityName(raw).toLowerCase();
    const partial = CITIES_LIST.find((c) =>
      c.toLowerCase().startsWith(cleaned)
    );
    return partial || raw;
  }, [location]);

  const initialLat = initialProfile?.latitude;
  const initialLng = initialProfile?.longitude;

  const mapCoordinates = React.useMemo<[number, number] | null>(() => {
    if (typeof watchedLat === "number" && typeof watchedLng === "number") {
      return [watchedLat, watchedLng];
    }
    if (typeof initialLat === "number" && typeof initialLng === "number") {
      return [initialLat, initialLng];
    }
    const cleaned = cleanCityName(resolvedCity);
    const cityCfg = GEO_CONFIG[cleaned];
    if (cityCfg) {
      return [cityCfg.coords.lat, cityCfg.coords.lng];
    }
    return [20.9676, -89.6241];
  }, [watchedLat, watchedLng, initialLat, initialLng, resolvedCity]);

  const reverseGeocodeCoordinates = React.useCallback(
    async (lat: number, lng: number) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
          {
            signal: controller.signal,
            headers: { "Accept-Language": "es" },
          }
        );
        clearTimeout(timeout);
        if (!res.ok) return;

        const data = await res.json();
        const addr = data.address || {};
        const rawCity =
          addr.city ||
          addr.town ||
          addr.municipality ||
          addr.county ||
          addr.village ||
          addr.state_district ||
          "";

        let cityName = cleanCityName(rawCity);
        if (!GEO_CONFIG[cityName]) {
          cityName = findNearestCityAndZone(lat, lng).city;
        }
        const cityCfg = GEO_CONFIG[cityName];
        const fullCity = cityCfg ? `${cityName}, ${cityCfg.state}` : cityName;
        const matchedCity =
          CITIES_LIST.find((c) => c.toLowerCase() === fullCity.toLowerCase()) ||
          CITIES_LIST.find((c) =>
            c.toLowerCase().startsWith(cityName.toLowerCase())
          ) ||
          fullCity;

        if (matchedCity) {
          setValue("location", matchedCity, {
            shouldValidate: true,
            shouldDirty: true,
          });
        }

        const road = addr.road || "";
        const houseNumber = addr.house_number ? `#${addr.house_number}` : "";
        const suburb =
          addr.suburb || addr.neighbourhood || addr.quarter || "";
        const postcode = addr.postcode || "";
        const formatted = [
          [road, houseNumber].filter(Boolean).join(" "),
          suburb,
          cityName,
          postcode ? `C.P. ${postcode}` : "",
        ]
          .filter(Boolean)
          .join(", ");

        if (formatted || data.display_name) {
          setValue("address_details", formatted || data.display_name, {
            shouldValidate: true,
            shouldDirty: true,
          });
        }
      } catch {
        // Ignore geocoding network failures; coordinates are already saved
      }
    },
    [setValue]
  );

  const handleMapSelectCoordinates = React.useCallback(
    (lat: number, lng: number) => {
      setValue("latitude", lat, { shouldValidate: true, shouldDirty: true });
      setValue("longitude", lng, { shouldValidate: true, shouldDirty: true });
      void reverseGeocodeCoordinates(lat, lng);
    },
    [setValue, reverseGeocodeCoordinates]
  );

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Geolocalización no disponible", {
        description: "Tu navegador no soporta obtener la ubicación actual.",
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setValue("latitude", lat, { shouldValidate: true, shouldDirty: true });
        setValue("longitude", lng, { shouldValidate: true, shouldDirty: true });
        void reverseGeocodeCoordinates(lat, lng);
        toast.success("Ubicación actualizada", {
          description: "Se capturó tu ubicación actual en el mapa.",
        });
      },
      () => {
        toast.error("No se pudo obtener tu ubicación", {
          description: "Verifica los permisos de ubicación en tu navegador.",
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleDiscard = () => {
    handleReset();
    toast.info("Cambios descartados", {
      description:
        "Se restauraron los valores anteriores de tu perfil corporativo.",
    });
  };

  return (
    <form onSubmit={onSubmit} method="POST" className="space-y-5 w-full">
      {/* Header compacto con acción principal única */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
              Perfil de empresa
            </h1>
            {isDirty && (
              <Badge
                variant="outline"
                className="border-warning-foreground/30 bg-warning text-warning-foreground text-xs font-medium"
              >
                Sin guardar
              </Badge>
            )}
          </div>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Administra la información que ven las personas al consultar tus vacantes.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {isDirty && (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={handleDiscard}
              className="h-12 sm:h-9 rounded-lg text-muted-foreground hover:text-foreground"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Descartar</span>
            </Button>
          )}
          <Button
            type="submit"
            disabled={isSaving || !isDirty}
            className="h-12 sm:h-9 rounded-lg"
          >
            {isSaving ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                <span>Guardando...</span>
              </>
            ) : (
              <span>Guardar perfil</span>
            )}
          </Button>
        </div>
      </div>

      {/* Cabecera de identidad compacta (portada + logo, sin card contenedora) */}
      <div className="space-y-0">
        <div className="relative w-full h-28 sm:h-36 rounded-xl border border-border bg-muted/40 overflow-hidden">
          {bannerUrl ? (
            <img
              src={bannerUrl}
              alt="Portada de la empresa"
              className="w-full h-full object-cover object-center block"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground px-4 text-center">
              <ImageIcon aria-hidden="true" className="size-6 stroke-[1.5]" />
              <span className="text-xs font-medium text-foreground mt-1">
                Imagen de portada comercial
              </span>
              <span className="text-[11px] text-muted-foreground">
                Recomendado: 1200 × 400 px
              </span>
            </div>
          )}

          <div className="absolute top-3 right-3 z-20">
            <label
              className={cn(
                "inline-flex items-center justify-center h-8 px-3 rounded-lg border border-border bg-background/90 backdrop-blur-xs text-xs font-medium text-foreground hover:bg-background gap-1.5 cursor-pointer transition-colors",
                (isSaving || isUploadingBanner) &&
                  "opacity-50 pointer-events-none"
              )}
            >
              {isUploadingBanner ? (
                <>
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  <span>Subiendo...</span>
                </>
              ) : (
                <>
                  <Upload aria-hidden="true" className="size-3.5" />
                  <span>{bannerUrl ? "Cambiar portada" : "Subir portada"}</span>
                </>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={isSaving || isUploadingBanner}
                onChange={handleBannerChange}
                className="sr-only"
                aria-label="Subir portada"
              />
            </label>
          </div>
        </div>

        <div className="px-2 sm:px-4 pt-0 -mt-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3 relative z-10">
          <div className="flex items-end gap-3.5 min-w-0 flex-1">
            <div className="relative size-16 sm:size-[72px] rounded-xl bg-background border-2 border-background ring-1 ring-border shadow-xs overflow-hidden shrink-0 flex items-center justify-center">
              {isUploadingLogo ? (
                <Loader2
                  aria-hidden="true"
                  className="size-5 animate-spin text-primary"
                />
              ) : logoUrl ? (
                <img
                  src={logoUrl}
                  alt={companyName || "Logo"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Building2
                  aria-hidden="true"
                  className="size-6 text-muted-foreground/70"
                />
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                disabled={isSaving || isUploadingLogo}
                onChange={handleLogoChange}
                className="absolute inset-0 opacity-0 cursor-pointer"
                aria-label="Subir logo"
              />
            </div>

            <div className="pb-0.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-semibold leading-tight text-foreground break-words">
                  {companyName && companyName.trim() !== ""
                    ? companyName
                    : "Nombre de tu empresa"}
                </h2>
                {isVerified ? (
                  <Badge
                    variant="outline"
                    className="border-success-foreground/20 bg-success text-success-foreground text-[11px] font-medium"
                  >
                    Verificada
                  </Badge>
                ) : (
                  <Link
                    href="/dashboard/company/verification"
                    className="inline-flex items-center gap-1 rounded-full bg-warning text-warning-foreground px-2.5 py-0.5 text-[11px] font-medium hover:opacity-90 transition-opacity"
                  >
                    <span>Sin verificar</span>
                    <ExternalLink aria-hidden="true" className="size-3" />
                  </Link>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {[
                  industry ? INDUSTRY_LABELS[industry] || industry : null,
                  resolvedCity || null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Completa los datos de tu empresa"}
              </p>
            </div>
          </div>

          <label
            className={cn(
              "inline-flex items-center justify-center h-8 px-3 rounded-lg border border-input bg-background text-xs font-medium text-foreground hover:bg-accent gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto transition-colors",
              (isSaving || isUploadingLogo) && "opacity-50 pointer-events-none"
            )}
          >
            {isUploadingLogo ? (
              <>
                <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                <span>Subiendo...</span>
              </>
            ) : (
              <>
                <Upload aria-hidden="true" className="size-3.5" />
                <span>{logoUrl ? "Cambiar logo" : "Subir logo"}</span>
              </>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              disabled={isSaving || isUploadingLogo}
              onChange={handleLogoChange}
              className="sr-only"
              aria-label="Cambiar foto de perfil"
            />
          </label>
        </div>
      </div>

      {/* Flujo unificado en 1 sola columna centrada (max-w-2xl) con separadores finos */}
      <div className="w-full max-w-2xl mx-auto divide-y divide-border/60 border-t border-border/60">
        {/* Sección 1: Información de la empresa */}
        <section className="py-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Información de la empresa
          </h3>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="company_name" className={LABEL_CLASS}>
                Nombre comercial
              </label>
              <Input
                id="company_name"
                type="text"
                placeholder="Ej. Hotel Tierra Maya"
                {...register("company_name")}
                className={CONTROL_CLASS}
              />
              {errors.company_name && (
                <p className="text-xs font-medium text-destructive">
                  {errors.company_name.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="company_industry" className={LABEL_CLASS}>
                  Sector
                </label>
                <Select
                  value={industry || ""}
                  onValueChange={(val) =>
                    setValue("industry", val || "", {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                >
                  <SelectTrigger id="company_industry" className={CONTROL_CLASS}>
                    <SelectValue placeholder="Selecciona un sector">
                      {(val: string | null) =>
                        (val && INDUSTRY_LABELS[val]) ||
                        val ||
                        "Selecciona un sector"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(INDUSTRY_LABELS).map(([val, label]) => (
                      <SelectItem key={val} value={val}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.industry && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.industry.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="company_size" className={LABEL_CLASS}>
                  Tamaño de la empresa
                </label>
                <Select
                  value={companySize || ""}
                  onValueChange={(val) =>
                    setValue("company_size", val || undefined, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                >
                  <SelectTrigger id="company_size" className={CONTROL_CLASS}>
                    <SelectValue placeholder="Selecciona el tamaño">
                      {(val: string | null) =>
                        (val && COMPANY_SIZE_LABELS[val]) ||
                        val ||
                        "Selecciona el tamaño"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(COMPANY_SIZE_LABELS).map(([val, label]) => (
                      <SelectItem key={val} value={val}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="company_description" className={LABEL_CLASS}>
                  Acerca de la empresa
                </label>
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    isWarningCount
                      ? "text-destructive font-medium"
                      : "text-muted-foreground"
                  )}
                >
                  {charCount} / 300
                </span>
              </div>
              <Textarea
                id="company_description"
                maxLength={300}
                rows={3}
                placeholder="Describe brevemente tu empresa, cultura laboral y enfoque..."
                {...register("description")}
                className="min-h-[84px] rounded-lg border-input bg-background px-3 py-2 text-sm font-normal resize-none shadow-none"
              />
              {errors.description && (
                <p className="text-xs font-medium text-destructive">
                  {errors.description.message}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Sección 2: Contacto y redes */}
        <section className="py-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Contacto y redes
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="company_phone" className={LABEL_CLASS}>
                WhatsApp
              </label>
              <Input
                id="company_phone"
                type="tel"
                placeholder="+52 999 000 0123"
                {...register("phone")}
                className={CONTROL_CLASS}
              />
              {errors.phone && (
                <p className="text-xs font-medium text-destructive">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="company_website" className={LABEL_CLASS}>
                Sitio web
              </label>
              <Input
                id="company_website"
                type="url"
                placeholder="https://empresa.com"
                {...register("website")}
                className={CONTROL_CLASS}
              />
              {errors.website && (
                <p className="text-xs font-medium text-destructive">
                  {errors.website.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="company_instagram" className={LABEL_CLASS}>
                Instagram
              </label>
              <Input
                id="company_instagram"
                type="text"
                placeholder="instagram.com/empresa"
                {...register("instagram_url")}
                className={CONTROL_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="company_facebook" className={LABEL_CLASS}>
                Facebook
              </label>
              <Input
                id="company_facebook"
                type="text"
                placeholder="facebook.com/empresa"
                {...register("facebook_url")}
                className={CONTROL_CLASS}
              />
            </div>
          </div>
        </section>

        {/* Sección 3: Ubicación de la empresa */}
        <section className="py-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Ubicación de la empresa
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUseCurrentLocation}
              className="h-12 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs text-foreground hover:bg-accent cursor-pointer"
            >
              <MapPin aria-hidden="true" className="size-3.5" />
              <span>Usar mi ubicación actual</span>
            </Button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="company_city" className={LABEL_CLASS}>
                Ciudad sede
              </label>
              <Select
                value={resolvedCity}
                onValueChange={(val) => {
                  if (!val) return;
                  setValue("location", val, {
                    shouldValidate: true,
                    shouldDirty: true,
                  });
                  const cleaned = cleanCityName(val);
                  const cityCfg = GEO_CONFIG[cleaned];
                  if (cityCfg) {
                    setValue("latitude", cityCfg.coords.lat, {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                    setValue("longitude", cityCfg.coords.lng, {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                  }
                }}
              >
                <SelectTrigger id="company_city" className={CONTROL_CLASS}>
                  <SelectValue placeholder="Selecciona la ciudad sede" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {CITIES_LIST.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.location && (
                <p className="text-xs font-medium text-destructive">
                  {errors.location.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="company_address" className={LABEL_CLASS}>
                Dirección
              </label>
              <Input
                id="company_address"
                type="text"
                placeholder="Centro, Mérida, Yucatán, México"
                {...register("address_details")}
                className={CONTROL_CLASS}
              />
            </div>

            <OnboardingLeafletMap
              coordinates={mapCoordinates}
              onSelectCoordinates={handleMapSelectCoordinates}
            />
          </div>
        </section>
      </div>
    </form>
  );
}
