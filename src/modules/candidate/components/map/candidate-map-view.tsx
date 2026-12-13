"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  Briefcase01Icon,
  Location01Icon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GeoCoordinate } from "@/config/geo";
import {
  DEFAULT_MAP_RADIUS_KM,
  MAP_RADIUS_OPTIONS_KM,
  type MapRadiusKm,
} from "../../schemas/nearby-companies.schema";
import {
  filterCompaniesWithinRadius,
  type CandidateMapInitialData,
  type NearbyCompanyPinWithDistance,
} from "../../services/nearby-companies";
import { CompanyVacanciesSheet } from "./company-vacancies-sheet";

const NearbyCompaniesLeafletMap = dynamic(
  () =>
    import("./nearby-companies-leaflet-map").then(
      (mod) => mod.NearbyCompaniesLeafletMap
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Cargando mapa"
        className="h-full w-full bg-muted/40 animate-pulse flex items-center justify-center text-sm text-muted-foreground"
      >
        Cargando mapa…
      </div>
    ),
  }
);

type GeoStatus = "locating" | "precise" | "denied" | "unavailable";

export interface CandidateMapViewProps {
  initialData: CandidateMapInitialData;
}

export function CandidateMapView({ initialData }: CandidateMapViewProps) {
  const [userCoords, setUserCoords] = React.useState<GeoCoordinate>(
    initialData.fallbackCenter
  );
  const [geoStatus, setGeoStatus] = React.useState<GeoStatus>(() =>
    typeof window !== "undefined" && !("geolocation" in navigator)
      ? "unavailable"
      : "locating"
  );
  const [radiusKm, setRadiusKm] = React.useState<MapRadiusKm>(
    DEFAULT_MAP_RADIUS_KM
  );
  const [selectedCompany, setSelectedCompany] =
    React.useState<NearbyCompanyPinWithDistance | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const fetchGeolocation = React.useCallback((isCancelled?: () => boolean) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (isCancelled?.()) return;
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setGeoStatus("precise");
      },
      (error) => {
        if (isCancelled?.()) return;
        setGeoStatus(
          error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }, []);

  const requestPreciseLocation = React.useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("unavailable");
      return;
    }
    setGeoStatus("locating");
    fetchGeolocation();
  }, [fetchGeolocation]);

  React.useEffect(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      return;
    }
    let cancelled = false;
    fetchGeolocation(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchGeolocation]);

  const nearbyCompanies = React.useMemo(
    () =>
      filterCompaniesWithinRadius(
        initialData.companies,
        userCoords.lat,
        userCoords.lng,
        radiusKm
      ),
    [initialData.companies, userCoords.lat, userCoords.lng, radiusKm]
  );

  const totalVacanciesCount = React.useMemo(
    () =>
      nearbyCompanies.reduce(
        (total, company) => total + company.vacancies.length,
        0
      ),
    [nearbyCompanies]
  );

  const handleSelectCompany = React.useCallback(
    (company: NearbyCompanyPinWithDistance) => {
      setSelectedCompany(company);
      setSheetOpen(true);
    },
    []
  );

  const handleSheetOpenChange = React.useCallback((nextOpen: boolean) => {
    setSheetOpen(nextOpen);
    if (!nextOpen) {
      setSelectedCompany(null);
    }
  }, []);

  return (
    <section
      aria-label="Mapa de empresas cercanas con vacantes"
      className="relative -mx-6 -mt-4 -mb-32 md:-m-6 lg:-mx-8 lg:-my-8 h-[calc(100dvh-148px)] md:h-[calc(100dvh-78px)] w-[calc(100%+3rem)] md:w-[calc(100%+3rem)] lg:w-[calc(100%+4rem)] overflow-hidden bg-muted/20"
    >
      {/* Full-bleed OpenStreetMap + Leaflet Map */}
      <NearbyCompaniesLeafletMap
        center={userCoords}
        isPreciseUserLocation={geoStatus === "precise"}
        radiusKm={radiusKm}
        companies={nearbyCompanies}
        selectedCompanyId={selectedCompany?.companyId ?? null}
        onSelectCompany={handleSelectCompany}
      />

      {/* Floating top controls: radius selector + GPS trigger */}
      <div className="pointer-events-none absolute top-3 inset-x-3 z-[400] flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-col gap-2 max-w-full">
          <div
            role="group"
            aria-label="Radio de búsqueda en kilómetros"
            className="inline-flex items-center gap-1 p-1 rounded-[12px] border border-border bg-background/92 backdrop-blur-md shadow-md overflow-x-auto max-w-full"
          >
            <span className="text-[12px] font-semibold text-muted-foreground px-2 shrink-0">
              Radio
            </span>
            {MAP_RADIUS_OPTIONS_KM.map((option) => {
              const active = radiusKm === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRadiusKm(option)}
                  className={cn(
                    "min-h-[48px] min-w-[54px] px-3 rounded-[9px] text-[13px] font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-transparent text-foreground hover:bg-muted"
                  )}
                >
                  {option} km
                </button>
              );
            })}
          </div>

          <p
            role="status"
            aria-live="polite"
            className="inline-flex items-center self-start px-3 py-1.5 rounded-[10px] border border-border bg-background/92 backdrop-blur-md shadow-sm text-[12px] font-medium text-foreground"
          >
            {nearbyCompanies.length === 0
              ? `Sin empresas con vacantes en ${radiusKm} km`
              : `${nearbyCompanies.length} ${
                  nearbyCompanies.length === 1 ? "empresa" : "empresas"
                } · ${totalVacanciesCount} ${
                  totalVacanciesCount === 1 ? "vacante" : "vacantes"
                }`}
          </p>
        </div>

        <Button
          type="button"
          variant={geoStatus === "precise" ? "outline" : "default"}
          onClick={requestPreciseLocation}
          disabled={geoStatus === "locating"}
          className={cn(
            "pointer-events-auto min-h-[48px] px-4 rounded-[12px] gap-2 text-[13px] font-semibold shadow-md cursor-pointer",
            geoStatus === "precise" &&
              "bg-background/92 backdrop-blur-md border-border hover:bg-background"
          )}
        >
          <HugeiconsIcon
            icon={geoStatus === "locating" ? RefreshIcon : Location01Icon}
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className={cn(geoStatus === "locating" && "animate-spin")}
          />
          <span>
            {geoStatus === "locating" ? "Ubicando…" : "Mi ubicación"}
          </span>
        </Button>
      </div>

      {/* Floating bottom-left: GPS notice & quick-select company strip (WCAG keyboard/SR parity) */}
      <div className="pointer-events-none absolute bottom-4 left-3 right-16 z-[400] flex flex-col items-start gap-2">
        {(geoStatus === "denied" || geoStatus === "unavailable") && (
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-[10px] border border-border bg-background/92 backdrop-blur-md shadow-md text-[12px] leading-[17px] text-foreground max-w-md"
          >
            <HugeiconsIcon
              icon={Alert02Icon}
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-foreground"
            />
            <span>
              {geoStatus === "denied"
                ? `GPS denegado · Mostrando zona ${initialData.fallbackLabel}`
                : `GPS no disponible · Mostrando zona ${initialData.fallbackLabel}`}
            </span>
          </div>
        )}

        {nearbyCompanies.length > 0 && (
          <div
            role="region"
            aria-label="Empresas encontradas en el radio"
            className="pointer-events-auto flex items-center gap-2 overflow-x-auto max-w-full pb-0.5"
          >
            {nearbyCompanies.map((company) => (
              <button
                key={company.companyId}
                type="button"
                onClick={() => handleSelectCompany(company)}
                className={cn(
                  "min-h-[48px] px-3.5 py-2 rounded-[12px] border backdrop-blur-md shadow-md text-left flex items-center gap-2.5 shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedCompany?.companyId === company.companyId
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background/92 text-foreground hover:bg-background"
                )}
              >
                <span className="text-[13px] font-semibold max-w-[160px] truncate">
                  {company.companyName}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0",
                    selectedCompany?.companyId === company.companyId
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-muted text-foreground"
                  )}
                >
                  <HugeiconsIcon
                    icon={Briefcase01Icon}
                    size={12}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{company.vacancies.length}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <CompanyVacanciesSheet
        company={selectedCompany}
        open={sheetOpen}
        onOpenChange={handleSheetOpenChange}
      />
    </section>
  );
}
