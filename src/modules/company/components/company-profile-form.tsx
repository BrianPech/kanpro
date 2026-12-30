"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useWatch } from "react-hook-form";
import {
  AsYouType,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  Eye,
  Globe,
  MapPin,
  Loader2,
  Image as ImageIcon,
  Phone,
  RotateCcw,
  ExternalLink,
} from "lucide-react";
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
import { uploadCompanyProfileAssetAction } from "../actions/profile";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { optimizeImageForStorage } from "@/lib/storage/optimize-upload";
import { GEO_CONFIG, cleanCityName, findNearestCityAndZone } from "@/config/geo";

const CompanyProfileLocationMap = dynamic(
  () =>
    import("./company-profile-location-map").then(
      (mod) => mod.CompanyProfileLocationMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-[60] bg-background flex flex-col items-center justify-center gap-2 text-muted-foreground">
        <Loader2 aria-hidden="true" className="size-6 animate-spin text-primary" />
        <span className="text-sm font-medium">Cargando mapa...</span>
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

const PHONE_COUNTRIES: { code: CountryCode; label: string; flag: string }[] = [
  { code: "MX", label: "México", flag: "🇲🇽" },
  { code: "US", label: "Estados Unidos", flag: "🇺🇸" },
  { code: "CA", label: "Canadá", flag: "🇨🇦" },
  { code: "GT", label: "Guatemala", flag: "🇬🇹" },
  { code: "BZ", label: "Belice", flag: "🇧🇿" },
  { code: "CO", label: "Colombia", flag: "🇨🇴" },
  { code: "AR", label: "Argentina", flag: "🇦🇷" },
  { code: "CL", label: "Chile", flag: "🇨🇱" },
  { code: "PE", label: "Perú", flag: "🇵🇪" },
  { code: "ES", label: "España", flag: "🇪🇸" },
];

function extractNationalPhoneInput(raw: string, country: CountryCode): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const parsed = parsePhoneNumberFromString(trimmed, country);
  if (parsed?.nationalNumber) {
    return new AsYouType(country).input(parsed.nationalNumber);
  }
  const callingCode = getCountryCallingCode(country);
  const withoutPrefix = trimmed.startsWith(`+${callingCode}`)
    ? trimmed.slice(callingCode.length + 1)
    : trimmed;
  const digits = withoutPrefix.replace(/\D/g, "");
  return digits ? new AsYouType(country).input(digits) : "";
}

function extractSocialHandle(raw: string, domains: string[]): string {
  let clean = raw.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  for (const domain of domains) {
    const prefix = `${domain}/`;
    if (clean.toLowerCase().startsWith(prefix)) {
      clean = clean.slice(prefix.length);
      break;
    }
  }
  return clean
    .replace(/^@+/, "")
    .split(/[?#]/)[0]
    .replace(/\/+$/, "")
    .trim();
}

function stripWebsiteProtocol(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, "");
}

export function CompanyProfileForm({
  initialProfile,
  userId,
  companyId,
  activeVacanciesCount = 0,
}: {
  initialProfile: InitialProfile;
  userId: string;
  companyId?: string;
  activeVacanciesCount?: number;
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
    phone,
    website,
    instagramUrl,
    facebookUrl,
    addressDetails,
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
      "phone",
      "website",
      "instagram_url",
      "facebook_url",
      "address_details",
      "latitude",
      "longitude",
    ],
  });

  const description = descriptionValue || "";
  const [isUploadingLogo, setIsUploadingLogo] = React.useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = React.useState(false);
  const [phoneCountry, setPhoneCountry] = React.useState<CountryCode>(() => {
    const initialRaw =
      initialProfile?.phone ||
      initialProfile?.contact_phone ||
      initialProfile?.whatsapp_number ||
      "";
    const parsed = parsePhoneNumberFromString(initialRaw, "MX");
    const detected = parsed?.country;
    if (detected && PHONE_COUNTRIES.some((c) => c.code === detected)) {
      return detected;
    }
    return "MX";
  });
  const [activeSection, setActiveSection] = React.useState<
    "info" | "contact" | "location" | "preview" | null
  >(null);

  const prevSavingRef = React.useRef(false);
  React.useEffect(() => {
    if (prevSavingRef.current && !isSaving && !isDirty && activeSection) {
      setActiveSection(null);
    }
    prevSavingRef.current = isSaving;
  }, [isSaving, isDirty, activeSection]);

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

      const formData = new FormData();
      formData.append("kind", "logo");
      if (activeCompanyId) {
        formData.append("companyId", activeCompanyId);
      }
      formData.append("file", optimizedFile);

      const uploadRes = await uploadCompanyProfileAssetAction(formData);
      if (!uploadRes.success) {
        throw new Error(uploadRes.error);
      }

      setValue("logo_url", uploadRes.data.publicUrl, {
        shouldValidate: true,
        shouldDirty: true,
      });
      toast.success("Logotipo actualizado", {
        description: "Recuerda guardar el perfil para confirmar los cambios.",
      });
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

      const formData = new FormData();
      formData.append("kind", "banner");
      if (activeCompanyId) {
        formData.append("companyId", activeCompanyId);
      }
      formData.append("file", optimizedFile);

      const uploadRes = await uploadCompanyProfileAssetAction(formData);
      if (!uploadRes.success) {
        throw new Error(uploadRes.error);
      }

      setValue("banner_url", uploadRes.data.publicUrl, {
        shouldValidate: true,
        shouldDirty: true,
      });
      toast.success("Portada actualizada", {
        description: "Recuerda guardar el perfil para confirmar los cambios.",
      });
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
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  };

  const handleDiscard = () => {
    handleReset();
    toast.info("Cambios descartados", {
      description:
        "Se restauraron los valores anteriores de tu perfil corporativo.",
    });
  };

  const sectionTitle =
    activeSection === "info"
      ? "Información de la empresa"
      : activeSection === "contact"
        ? "Contacto y redes"
        : activeSection === "location"
          ? "Ubicación"
          : "Vista previa pública";

  const infoSubtitle =
    [
      industry ? INDUSTRY_LABELS[industry] || industry : null,
      companySize ? COMPANY_SIZE_LABELS[companySize] || companySize : null,
    ]
      .filter(Boolean)
      .join(" · ") || "Nombre, sector, tamaño y descripción";

  const contactParts = [
    phone?.trim() || null,
    website?.trim() ? "Sitio web" : null,
    instagramUrl?.trim() ? "Instagram" : null,
    facebookUrl?.trim() ? "Facebook" : null,
  ].filter(Boolean);
  const hasContactData = contactParts.length > 0;
  const contactSubtitle = contactParts.join(" · ");

  const locationSubtitle =
    addressDetails?.trim() || resolvedCity || "Ciudad, dirección y mapa";

  const profileChecks = [
    { label: "nombre", done: Boolean(companyName?.trim()) },
    { label: "logo", done: Boolean(logoUrl?.trim()) },
    { label: "portada", done: Boolean(bannerUrl?.trim()) },
    { label: "descripción", done: Boolean(description.trim()) },
    { label: "contacto", done: hasContactData },
    { label: "ubicación", done: Boolean(addressDetails?.trim() || resolvedCity) },
  ];
  const completedCount = profileChecks.filter((c) => c.done).length;
  const completionPercent = Math.round(
    (completedCount / profileChecks.length) * 100
  );
  const missingLabels = profileChecks
    .filter((c) => !c.done)
    .map((c) => c.label);
  const missingSummary =
    missingLabels.length > 1
      ? `${missingLabels.slice(0, -1).join(", ")} y ${missingLabels[missingLabels.length - 1]}`
      : missingLabels[0] || "";

  return (
    <form onSubmit={onSubmit} method="POST" className="w-full max-w-lg mx-auto space-y-5">
      {/* Encabezado en escritorio (en móvil el título sube a la topbar con flecha atrás) */}
      <div className="hidden md:flex items-center justify-between gap-4">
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

        {isDirty && (
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={handleDiscard}
              className="h-9 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Descartar</span>
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="h-9 rounded-lg cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <span>Guardar</span>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Portada atrás de todo + Logo centrado + Nombre debajo de la portada + Ubicación + Badge */}
      <div className="flex flex-col items-center">
        <div className="relative w-full h-36 sm:h-44 rounded-2xl border border-border bg-muted/50 overflow-hidden">
          {bannerUrl ? (
            <img
              src={bannerUrl}
              alt="Portada de la empresa"
              className="w-full h-full object-cover object-center block"
            />
          ) : (
            <div className="w-full h-full pb-8 flex flex-col items-center justify-center gap-1 text-muted-foreground/70">
              <ImageIcon aria-hidden="true" className="size-6 stroke-[1.5]" />
              <span className="text-xs font-medium">Agregar portada</span>
            </div>
          )}

          <label
            className={cn(
              "group absolute top-2 right-2 z-10 inline-flex size-12 items-center justify-center rounded-full cursor-pointer",
              (isSaving || isUploadingBanner) && "opacity-50 pointer-events-none"
            )}
          >
            <span className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card/95 backdrop-blur-xs text-foreground shadow-sm transition-colors group-hover:bg-card group-focus-within:ring-2 group-focus-within:ring-ring group-focus-within:ring-offset-2">
              {isUploadingBanner ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Camera aria-hidden="true" className="size-4" />
              )}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={isSaving || isUploadingBanner}
              onChange={handleBannerChange}
              className="sr-only"
              aria-label={bannerUrl ? "Cambiar portada" : "Subir portada"}
            />
          </label>
        </div>

        {/* Logo centrado superpuesto al borde inferior de la portada */}
        <div className="relative -mt-12 z-10 inline-flex items-center justify-center">
          <div className="size-24 rounded-2xl bg-card border-4 border-background ring-1 ring-border shadow-md overflow-hidden shrink-0 flex items-center justify-center">
            {isUploadingLogo ? (
              <Loader2
                aria-hidden="true"
                className="size-6 animate-spin text-primary"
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
                className="size-8 text-muted-foreground/70"
              />
            )}
          </div>

          <label
            className={cn(
              "group absolute -bottom-1.5 -right-1.5 inline-flex size-12 items-center justify-center rounded-full cursor-pointer",
              (isSaving || isUploadingLogo) && "opacity-50 pointer-events-none"
            )}
          >
            <span className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors group-hover:bg-accent group-focus-within:ring-2 group-focus-within:ring-ring group-focus-within:ring-offset-2">
              {isUploadingLogo ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Camera aria-hidden="true" className="size-4" />
              )}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              disabled={isSaving || isUploadingLogo}
              onChange={handleLogoChange}
              className="sr-only"
              aria-label={logoUrl ? "Cambiar logo" : "Subir logo"}
            />
          </label>
        </div>

        {/* Nombre, ubicación y badge claramente debajo de la portada y del logo */}
        <div className="mt-3 flex flex-col items-center text-center gap-1.5 px-4 w-full">
          <h2 className="text-xl sm:text-2xl font-semibold leading-tight tracking-tight text-foreground break-words max-w-full">
            {companyName && companyName.trim() !== ""
              ? companyName
              : "Nombre de tu empresa"}
          </h2>

          {resolvedCity && (
            <p className="inline-flex items-center justify-center gap-1 text-sm text-muted-foreground">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
              <span>{resolvedCity}</span>
            </p>
          )}

          <div className="flex items-center justify-center gap-2 flex-wrap pt-0.5">
            {isVerified ? (
              <Badge
                variant="outline"
                className="gap-1 rounded-full border-success-foreground/20 bg-success text-success-foreground px-3 py-1 text-xs font-medium"
              >
                <CheckCircle2 aria-hidden="true" className="size-3.5 shrink-0" />
                <span>Verificado</span>
              </Badge>
            ) : (
              <Link
                href="/dashboard/company/verification"
                className="inline-flex items-center gap-1.5 rounded-full bg-warning text-warning-foreground px-3 py-1 text-xs font-medium hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Sin verificar</span>
                <ExternalLink aria-hidden="true" className="size-3" />
              </Link>
            )}
          </div>

          {/* Guardar cambios rápidos cuando se actualiza portada o logo desde el resumen */}
          {isDirty && !activeSection && (
            <div className="md:hidden w-full flex items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={handleDiscard}
                className="min-h-12 flex-1 rounded-xl cursor-pointer"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Descartar</span>
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="min-h-12 flex-1 rounded-xl cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <span>Guardar</span>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Progreso del perfil: visible solo si falta completar (< 100%) */}
      {completionPercent < 100 && (
        <section
          aria-label="Progreso del perfil de empresa"
          className="rounded-2xl border border-border bg-card p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              Progreso del perfil
            </span>
            <span className="text-sm font-semibold tabular-nums text-primary">
              {completionPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={completionPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progreso del perfil: ${completionPercent}%`}
            className="h-2 w-full rounded-full bg-muted overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
          {missingSummary && (
            <p className="text-xs text-muted-foreground">
              Falta: {missingSummary}
            </p>
          )}
        </section>
      )}

      {/* Secciones editables: cada una abre su propia pantalla con Guardar fijo abajo */}
      <section aria-label="Secciones del perfil de empresa" className="space-y-2">
        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setActiveSection("info")}
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Building2 aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Información de la empresa
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                {infoSubtitle}
              </span>
            </div>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("contact")}
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Globe
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0",
                hasContactData ? "text-muted-foreground" : "text-primary"
              )}
            />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Contacto y redes
              </span>
              {hasContactData ? (
                <span className="block text-xs text-muted-foreground truncate">
                  {contactSubtitle}
                </span>
              ) : (
                <span className="block text-xs font-semibold text-primary truncate">
                  + Agregar contacto
                </span>
              )}
            </div>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("location")}
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <MapPin aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Dirección de la empresa
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                {locationSubtitle}
              </span>
            </div>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
          </button>
        </div>
      </section>

      {/* Accesos rápidos: Ver perfil público y Mis vacantes */}
      <section aria-label="Accesos rápidos de empresa" className="space-y-2">
        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setActiveSection("preview")}
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Eye aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Ver perfil público
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                Cómo ven tu empresa los candidatos
              </span>
            </div>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
          </button>

          <Link
            href="/dashboard/company/vacancies"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Briefcase aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Mis vacantes
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                {activeVacanciesCount === 1
                  ? "1 vacante activa"
                  : `${activeVacanciesCount} vacantes activas`}
              </span>
            </div>
            <Badge
              variant="secondary"
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums shrink-0"
            >
              {activeVacanciesCount}
            </Badge>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
          </Link>
        </div>
      </section>

      {/* Pantalla completa de mapa mapcn para Dirección de la empresa */}
      {activeSection === "location" && (
        <CompanyProfileLocationMap
          coordinates={mapCoordinates}
          addressDetails={addressDetails || ""}
          cityLabel={resolvedCity}
          isDirty={isDirty}
          isSaving={isSaving}
          onSelectCoordinates={handleMapSelectCoordinates}
          onAddressChange={(val) =>
            setValue("address_details", val, {
              shouldValidate: true,
              shouldDirty: true,
            })
          }
          onClose={() => setActiveSection(null)}
        />
      )}

      {/* Pantalla dedicada por sección: sin barra de navegación inferior y con Guardar fijo abajo */}
      {activeSection && activeSection !== "location" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={sectionTitle}
          className="fixed inset-0 z-[60] bg-background flex flex-col"
        >
          {/* Topbar de la pantalla de sección */}
          <div className="shrink-0 flex items-center gap-1 min-h-14 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setActiveSection(null)}
              aria-label="Regresar a Perfil de empresa"
              className="-ml-2 size-12 shrink-0 rounded-full text-foreground hover:bg-accent cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <h2 className="text-lg font-semibold leading-6 text-foreground truncate">
              {sectionTitle}
            </h2>
          </div>

          {/* Contenido de la sección */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
            <div className="w-full max-w-lg mx-auto space-y-4">
              {activeSection === "info" && (
                <>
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
                      aria-describedby="company_description_help"
                      maxLength={300}
                      rows={8}
                      placeholder="Describe brevemente tu empresa, cultura laboral y enfoque..."
                      {...register("description")}
                      className="min-h-[196px] rounded-lg border-input bg-background px-3.5 py-2.5 text-base sm:text-sm leading-relaxed font-normal resize-none shadow-none"
                    />
                    <p
                      id="company_description_help"
                      className="text-xs text-muted-foreground"
                    >
                      Los candidatos verán esto en tus vacantes.
                    </p>
                    {errors.description && (
                      <p className="text-xs font-medium text-destructive">
                        {errors.description.message}
                      </p>
                    )}
                  </div>
                </>
              )}

              {activeSection === "contact" && (
                <div className="space-y-6">
                  {/* Contacto directo */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Contacto directo
                    </h3>

                    <div className="space-y-1.5">
                      <label htmlFor="company_phone" className={LABEL_CLASS}>
                        WhatsApp
                      </label>
                      <div
                        className={cn(
                          "flex h-12 sm:h-10 w-full items-stretch rounded-xl border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:border-ring transition-shadow",
                          errors.phone && "border-destructive focus-within:ring-destructive/30 focus-within:border-destructive"
                        )}
                      >
                        <Select
                          value={phoneCountry}
                          onValueChange={(val) => {
                            if (!val) return;
                            const nextCountry = val as CountryCode;
                            setPhoneCountry(nextCountry);
                            const currentDigits = extractNationalPhoneInput(
                              phone || "",
                              phoneCountry
                            ).replace(/\D/g, "");
                            if (currentDigits) {
                              const nextCode = getCountryCallingCode(nextCountry);
                              setValue("phone", `+${nextCode}${currentDigits}`, {
                                shouldValidate: true,
                                shouldDirty: true,
                              });
                            }
                          }}
                        >
                          <SelectTrigger
                            aria-label="Código de país de WhatsApp"
                            className="h-full data-[size=default]:h-full w-auto shrink-0 rounded-none border-0 border-r border-input bg-muted/40 hover:bg-muted/60 px-3 gap-1.5 text-sm font-medium text-foreground shadow-none focus-visible:ring-0 cursor-pointer"
                          >
                            <span className="whitespace-nowrap">
                              {PHONE_COUNTRIES.find((c) => c.code === phoneCountry)?.flag}{" "}
                              +{getCountryCallingCode(phoneCountry)}
                            </span>
                          </SelectTrigger>
                          <SelectContent className="min-w-[220px]">
                            {PHONE_COUNTRIES.map((c) => (
                              <SelectItem key={c.code} value={c.code}>
                                <span className="flex items-center gap-2">
                                  <span>{c.flag}</span>
                                  <span>{c.label}</span>
                                  <span className="text-muted-foreground">
                                    +{getCountryCallingCode(c.code)}
                                  </span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <input
                          id="company_phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel-national"
                          placeholder={phoneCountry === "MX" ? "999 000 0123" : "Número de teléfono"}
                          value={extractNationalPhoneInput(phone || "", phoneCountry)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const trimmed = raw.trim();
                            if (trimmed.startsWith("+")) {
                              const parsed = parsePhoneNumberFromString(trimmed);
                              if (
                                parsed?.country &&
                                PHONE_COUNTRIES.some((c) => c.code === parsed.country)
                              ) {
                                setPhoneCountry(parsed.country);
                                setValue("phone", parsed.number, {
                                  shouldValidate: true,
                                  shouldDirty: true,
                                });
                                return;
                              }
                            }
                            const digits = raw.replace(/\D/g, "");
                            const callingCode = getCountryCallingCode(phoneCountry);
                            setValue("phone", digits ? `+${callingCode}${digits}` : "", {
                              shouldValidate: true,
                              shouldDirty: true,
                            });
                          }}
                          aria-invalid={Boolean(errors.phone)}
                          className="h-full w-full min-w-0 bg-transparent px-3.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground outline-none"
                        />
                      </div>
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
                      <div className="flex h-12 sm:h-10 w-full items-stretch rounded-xl border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:border-ring transition-shadow">
                        <span
                          aria-hidden="true"
                          className="inline-flex items-center pl-3.5 pr-1 text-muted-foreground select-none shrink-0"
                        >
                          <Globe className="size-4" />
                        </span>
                        <input
                          id="company_website"
                          type="text"
                          inputMode="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="empresa.com"
                          value={stripWebsiteProtocol(website || "")}
                          onChange={(e) => {
                            const clean = stripWebsiteProtocol(e.target.value);
                            setValue("website", clean, {
                              shouldValidate: true,
                              shouldDirty: true,
                            });
                          }}
                          className="h-full w-full bg-transparent pl-2 pr-3.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground outline-none"
                        />
                      </div>
                      {errors.website && (
                        <p className="text-xs font-medium text-destructive">
                          {errors.website.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Redes sociales */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Redes sociales
                    </h3>

                    <div className="space-y-1.5">
                      <label htmlFor="company_instagram" className={LABEL_CLASS}>
                        Instagram
                      </label>
                      <div className="flex h-12 sm:h-10 w-full items-stretch rounded-xl border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:border-ring transition-shadow">
                        <span
                          aria-hidden="true"
                          className="inline-flex items-center px-3 border-r border-input bg-muted/40 text-sm text-muted-foreground select-none shrink-0"
                        >
                          instagram.com/
                        </span>
                        <input
                          id="company_instagram"
                          type="text"
                          inputMode="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="empresa"
                          value={extractSocialHandle(instagramUrl || "", ["instagram.com", "instagr.am"])}
                          onChange={(e) => {
                            const handle = extractSocialHandle(e.target.value, [
                              "instagram.com",
                              "instagr.am",
                            ]);
                            setValue(
                              "instagram_url",
                              handle ? `https://instagram.com/${handle}` : "",
                              {
                                shouldValidate: true,
                                shouldDirty: true,
                              }
                            );
                          }}
                          className="h-full w-full bg-transparent px-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground outline-none min-w-0"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="company_facebook" className={LABEL_CLASS}>
                        Facebook
                      </label>
                      <div className="flex h-12 sm:h-10 w-full items-stretch rounded-xl border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:border-ring transition-shadow">
                        <span
                          aria-hidden="true"
                          className="inline-flex items-center px-3 border-r border-input bg-muted/40 text-sm text-muted-foreground select-none shrink-0"
                        >
                          facebook.com/
                        </span>
                        <input
                          id="company_facebook"
                          type="text"
                          inputMode="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="empresa"
                          value={extractSocialHandle(facebookUrl || "", ["facebook.com", "fb.com"])}
                          onChange={(e) => {
                            const handle = extractSocialHandle(e.target.value, [
                              "facebook.com",
                              "fb.com",
                            ]);
                            setValue(
                              "facebook_url",
                              handle ? `https://facebook.com/${handle}` : "",
                              {
                                shouldValidate: true,
                                shouldDirty: true,
                              }
                            );
                          }}
                          className="h-full w-full bg-transparent px-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground outline-none min-w-0"
                        />
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Visible para candidatos. Todos son opcionales.
                  </p>
                </div>
              )}

              {activeSection === "preview" && (
                <div className="space-y-5">
                  <div className="flex flex-col items-center text-center">
                    <div className="w-full h-36 sm:h-44 rounded-2xl border border-border bg-muted/50 overflow-hidden">
                      {bannerUrl ? (
                        <img
                          src={bannerUrl}
                          alt="Portada de la empresa"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                          <ImageIcon aria-hidden="true" className="size-8 stroke-[1.5]" />
                        </div>
                      )}
                    </div>

                    <div className="-mt-12 relative z-10 size-24 rounded-2xl bg-card border-4 border-background ring-1 ring-border shadow-md overflow-hidden flex items-center justify-center">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt={companyName || "Logo"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Building2 aria-hidden="true" className="size-8 text-muted-foreground/70" />
                      )}
                    </div>

                    <h3 className="mt-3 text-xl font-semibold text-foreground">
                      {companyName?.trim() || "Nombre de tu empresa"}
                    </h3>
                    {resolvedCity && (
                      <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                        <span>{resolvedCity}</span>
                      </p>
                    )}

                    <div className="mt-2 flex items-center justify-center gap-2 flex-wrap">
                      {isVerified ? (
                        <Badge
                          variant="outline"
                          className="gap-1 rounded-full border-success-foreground/20 bg-success text-success-foreground px-3 py-1 text-xs font-medium"
                        >
                          <CheckCircle2 aria-hidden="true" className="size-3.5 shrink-0" />
                          <span>Verificado</span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="rounded-full bg-warning text-warning-foreground px-3 py-1 text-xs font-medium"
                        >
                          Sin verificar
                        </Badge>
                      )}
                      {industry && (
                        <Badge variant="secondary" className="rounded-full text-xs">
                          {INDUSTRY_LABELS[industry] || industry}
                        </Badge>
                      )}
                      {companySize && (
                        <Badge variant="secondary" className="rounded-full text-xs">
                          {COMPANY_SIZE_LABELS[companySize] || companySize}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Acerca de la empresa
                    </h4>
                    <p className="text-sm leading-relaxed text-foreground">
                      {description.trim() || "Aún no has agregado una descripción de tu empresa."}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Ubicación y contacto
                    </h4>
                    <div className="space-y-2 text-sm text-foreground">
                      <p className="flex items-start gap-2">
                        <MapPin aria-hidden="true" className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                        <span>{addressDetails?.trim() || resolvedCity || "Ubicación no registrada"}</span>
                      </p>
                      {phone?.trim() && (
                        <p className="flex items-center gap-2">
                          <Phone aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
                          <span>{phone.trim()}</span>
                        </p>
                      )}
                      {website?.trim() && (
                        <p className="flex items-center gap-2">
                          <Globe aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
                          <span className="truncate">{website.trim()}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Briefcase aria-hidden="true" className="size-4 text-primary shrink-0" />
                      <span className="text-sm font-medium text-foreground truncate">
                        Vacantes publicadas
                      </span>
                    </div>
                    <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                      {activeVacanciesCount}
                    </Badge>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Botón Guardar fijo abajo (solo en pantallas de edición, no en vista previa) */}
          {activeSection !== "preview" && (
            <div className="shrink-0 bg-background/95 backdrop-blur-md p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
              <div className="w-full max-w-lg mx-auto">
                <Button
                  type="submit"
                  disabled={isSaving || !isDirty}
                  className="min-h-12 w-full rounded-xl cursor-pointer disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                >
                  {isSaving ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 animate-spin shrink-0" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>Guardar</span>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
