"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Globe,
  Info,
  MapPin,
  MessageCircle,
  Navigation,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const MiniLocationMap = dynamic(
  () =>
    import("@/components/ui/map").then((mod) => {
      const { Map, MapMarker, MarkerContent } = mod;
      return function PublicProfileMiniMap({
        lat,
        lng,
      }: {
        lat: number;
        lng: number;
      }) {
        return (
          <Map
            center={[lng, lat]}
            zoom={14}
            interactive={false}
            attributionControl={false}
            className="size-full pointer-events-none"
          >
            <MapMarker longitude={lng} latitude={lat}>
              <MarkerContent>
                <div className="size-4 rounded-full bg-primary border-2 border-white shadow-md ring-4 ring-primary/25" />
              </MarkerContent>
            </MapMarker>
          </Map>
        );
      };
    }),
  {
    ssr: false,
    loading: () => <div className="size-full bg-muted/60 animate-pulse" />,
  }
);

export interface CompanyPublicVacancy {
  id: string;
  title: string;
  salary_min?: number | null;
  salary_max?: number | null;
  location?: string | null;
  zone?: string | null;
}

export interface CompanyPublicProfileProps {
  companyName: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  industryLabel?: string | null;
  companySizeLabel?: string | null;
  isVerified?: boolean;
  description?: string | null;
  city?: string | null;
  addressDetails?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  website?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  vacancies?: CompanyPublicVacancy[];
  vacancyHrefPrefix?: string;
  isPreview?: boolean;
  missingCount?: number;
  onCompleteProfile?: () => void;
  className?: string;
}

function formatSalary(min?: number | null, max?: number | null): string | null {
  const fmt = (n: number) =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
      maximumFractionDigits: 0,
    }).format(n);

  if (typeof min === "number" && min > 0 && typeof max === "number" && max > min) {
    return `${fmt(min)} – ${fmt(max)}`;
  }
  if (typeof min === "number" && min > 0) return fmt(min);
  if (typeof max === "number" && max > 0) return fmt(max);
  return null;
}

function toExternalUrl(raw?: string | null): string | null {
  const clean = raw?.trim();
  if (!clean) return null;
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
}

function toWhatsAppUrl(phone?: string | null): string | null {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}`;
}

export function CompanyPublicProfile({
  companyName,
  logoUrl,
  bannerUrl,
  industryLabel,
  companySizeLabel,
  isVerified = false,
  description,
  city,
  addressDetails,
  latitude,
  longitude,
  phone,
  website,
  instagramUrl,
  facebookUrl,
  vacancies = [],
  vacancyHrefPrefix = "/dashboard/candidate/vacancies",
  isPreview = false,
  missingCount = 0,
  onCompleteProfile,
  className,
}: CompanyPublicProfileProps) {
  const cleanBanner = bannerUrl?.trim() || "";
  const cleanLogo = logoUrl?.trim() || "";
  const cleanDescription = description?.trim() || "";
  const cleanAddress = addressDetails?.trim() || "";
  const cleanCity = city?.trim() || "";
  const displayAddress = cleanAddress || cleanCity;
  const hasValidCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const directionsHref = hasValidCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
    : displayAddress
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(displayAddress)}`
      : null;

  const whatsappHref = toWhatsAppUrl(phone);
  const websiteHref = toExternalUrl(website);
  const instagramHref = toExternalUrl(instagramUrl);
  const facebookHref = toExternalUrl(facebookUrl);
  const hasContactLinks = Boolean(
    whatsappHref || websiteHref || instagramHref || facebookHref
  );

  const metaLine = [industryLabel, companySizeLabel].filter(Boolean).join(" · ");

  return (
    <div className={cn("w-full space-y-5", className)}>
      {/* Aviso de vista previa: neutro, fuera del perfil público */}
      {isPreview && (
        <div className="rounded-2xl border border-border bg-muted/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 text-foreground">
            <Info aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            <span className="font-medium leading-snug">
              {missingCount > 0
                ? `Así te ven · Faltan ${missingCount} ${missingCount === 1 ? "dato" : "datos"}`
                : "Así te ven los candidatos"}
            </span>
          </div>
          {missingCount > 0 && onCompleteProfile && (
            <button
              type="button"
              onClick={onCompleteProfile}
              className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline shrink-0 cursor-pointer min-h-8 px-1"
            >
              <span>Completar</span>
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Cabecera pública: banner de la empresa (imagen o franja verde sólida) + logo */}
      <div className="flex flex-col items-center text-center">
        {cleanBanner ? (
          <div className="w-full h-36 sm:h-44 rounded-2xl border border-border overflow-hidden bg-primary">
            <img
              src={cleanBanner}
              alt={`Portada de ${companyName}`}
              className="w-full h-full object-cover object-center block"
            />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="w-full h-24 sm:h-28 rounded-2xl bg-primary"
          />
        )}

        <div
          className={cn(
            "relative z-10 size-20 sm:size-24 rounded-2xl bg-card border-4 border-background ring-1 ring-border shadow-md overflow-hidden flex items-center justify-center",
            cleanBanner ? "-mt-10 sm:-mt-12" : "-mt-10"
          )}
        >
          {cleanLogo ? (
            <img
              src={cleanLogo}
              alt={companyName}
              className="w-full h-full object-cover"
            />
          ) : (
            <Building2 aria-hidden="true" className="size-8 text-muted-foreground/70" />
          )}
        </div>

        <div className="mt-3 flex flex-col items-center gap-1 px-2 max-w-full">
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-semibold leading-tight tracking-tight text-foreground break-words">
              {companyName}
            </h2>
            {isVerified && (
              <Badge
                variant="outline"
                className="gap-1 rounded-full border-success-foreground/20 bg-success text-success-foreground px-2.5 py-0.5 text-[11px] font-medium"
              >
                <CheckCircle2 aria-hidden="true" className="size-3 shrink-0" />
                <span>Verificado</span>
              </Badge>
            )}
          </div>

          {metaLine && (
            <p className="text-sm text-muted-foreground">{metaLine}</p>
          )}
        </div>
      </div>

      {/* Vacantes: prioridad principal para el candidato */}
      <section aria-labelledby="public-vacancies-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h3
            id="public-vacancies-heading"
            className="text-sm font-semibold text-foreground"
          >
            Vacantes ({vacancies.length})
          </h3>
        </div>

        {vacancies.length > 0 ? (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
            {vacancies.map((vac) => {
              const salary = formatSalary(vac.salary_min, vac.salary_max);
              const vacLocation = [vac.zone, vac.location]
                .filter(Boolean)
                .join(" · ");

              return (
                <Link
                  key={vac.id}
                  href={`${vacancyHrefPrefix}/${vac.id}`}
                  className="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted sm:hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-sm font-semibold text-foreground truncate">
                      {vac.title}
                    </span>
                    {vacLocation && (
                      <span className="block text-xs text-muted-foreground truncate">
                        {vacLocation}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {salary && (
                      <span className="text-sm font-semibold tabular-nums text-primary">
                        {salary}
                      </span>
                    )}
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 text-muted-foreground shrink-0"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card px-4 py-5 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Briefcase aria-hidden="true" className="size-4 shrink-0" />
            <span>Sin vacantes por ahora</span>
          </div>
        )}
      </section>

      {/* Acerca de la empresa (oculto si no hay descripción) */}
      {cleanDescription && (
        <section
          aria-labelledby="public-about-heading"
          className="rounded-2xl border border-border bg-card p-4 space-y-2"
        >
          <h3
            id="public-about-heading"
            className="text-sm font-semibold text-foreground"
          >
            Acerca de la empresa
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
            {cleanDescription}
          </p>
        </section>
      )}

      {/* Ubicación + mini mapa sin controles que abre "Cómo llegar" (oculto si no hay ubicación) */}
      {(displayAddress || hasValidCoords) && (
        <section
          aria-labelledby="public-location-heading"
          className="rounded-2xl border border-border bg-card p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              id="public-location-heading"
              className="text-sm font-semibold text-foreground"
            >
              Ubicación
            </h3>
            {directionsHref && (
              <a
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Navigation aria-hidden="true" className="size-3.5 shrink-0" />
                <span>Cómo llegar</span>
              </a>
            )}
          </div>

          {displayAddress && (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin aria-hidden="true" className="size-4 shrink-0 mt-0.5" />
              <span>{displayAddress}</span>
            </p>
          )}

          {hasValidCoords && directionsHref && (
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Cómo llegar a ${companyName}`}
              className="group relative block h-36 w-full rounded-xl border border-border overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <MiniLocationMap lat={latitude} lng={longitude} />
              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 backdrop-blur-xs px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm group-hover:bg-card transition-colors">
                <Navigation aria-hidden="true" className="size-3.5 text-primary" />
                <span>Cómo llegar</span>
              </span>
            </a>
          )}
        </section>
      )}

      {/* Contacto (oculto si no hay ningún canal) */}
      {hasContactLinks && (
        <section
          aria-labelledby="public-contact-heading"
          className="rounded-2xl border border-border bg-card p-4 space-y-3"
        >
          <h3
            id="public-contact-heading"
            className="text-sm font-semibold text-foreground"
          >
            Contacto
          </h3>
          <div className="flex flex-wrap gap-2">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3.5 text-sm font-medium text-primary hover:bg-primary/15 transition-colors"
              >
                <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            )}
            {websiteHref && (
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
              >
                <Globe aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
                <span>Sitio web</span>
                <ExternalLink aria-hidden="true" className="size-3.5 text-muted-foreground shrink-0" />
              </a>
            )}
            {instagramHref && (
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
              >
                <span>Instagram</span>
                <ExternalLink aria-hidden="true" className="size-3.5 text-muted-foreground shrink-0" />
              </a>
            )}
            {facebookHref && (
              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
              >
                <span>Facebook</span>
                <ExternalLink aria-hidden="true" className="size-3.5 text-muted-foreground shrink-0" />
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
