"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { addLocationMapTiles } from "@/modules/auth/components/location-map-theme";
import type { GeoCoordinate } from "@/config/geo";
import type { NearbyCompanyPinWithDistance } from "../../services/nearby-companies";

export interface NearbyCompaniesLeafletMapProps {
  center: GeoCoordinate;
  isPreciseUserLocation: boolean;
  radiusKm: number;
  companies: NearbyCompanyPinWithDistance[];
  selectedCompanyId: string | null;
  onSelectCompany: (company: NearbyCompanyPinWithDistance) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createUserLocationIcon(isPrecise: boolean): L.DivIcon {
  const label = isPrecise ? "Tu ubicación actual" : "Centro de búsqueda";
  return L.divIcon({
    className: "kanpro-candidate-user-pin",
    html: `<span aria-label="${label}" style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:var(--primary, #0f766e);opacity:0.25;"></span>
      <span style="width:14px;height:14px;border-radius:9999px;background:var(--primary, #0f766e);border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>
    </span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function createCompanyPinIcon(
  company: NearbyCompanyPinWithDistance,
  isSelected: boolean
): L.DivIcon {
  const count = company.vacancies.length;
  const safeName = escapeHtml(
    company.companyName.length > 22
      ? `${company.companyName.slice(0, 21)}…`
      : company.companyName
  );
  const bg = isSelected ? "var(--primary, #0f766e)" : "#0b0b0b";
  const ring = isSelected ? "0 0 0 3px rgba(15,118,110,0.35)," : "";

  return L.divIcon({
    className: "kanpro-company-map-pin",
    // min-height 48px invisible hit area wrapping the pill for WCAG 2.1 AA touch target compliance
    html: `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:48px;min-height:48px;cursor:pointer;transform:translate(-50%,-50%);">
      <span style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:9999px;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap;border:2px solid #ffffff;box-shadow:${ring}0 3px 10px rgba(0,0,0,0.28);background:${bg};color:#ffffff;">
        <span style="display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:9999px;background:#ffffff;color:#0b0b0b;font-size:11px;font-weight:800;">${count}</span>
        <span>${safeName}</span>
      </span>
    </span>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function NearbyCompaniesLeafletMap({
  center,
  isPreciseUserLocation,
  radiusKm,
  companies,
  selectedCompanyId,
  onSelectCompany,
}: NearbyCompaniesLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const radiusLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectCompanyRef = useRef(onSelectCompany);

  useEffect(() => {
    onSelectCompanyRef.current = onSelectCompany;
  }, [onSelectCompany]);

  // Initialize Leaflet map once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [center.lat, center.lng],
      zoom: 13,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);

    addLocationMapTiles(map);
    radiusLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    requestAnimationFrame(() => {
      map.invalidateSize();
    });

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      radiusLayerRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update user marker, radius circle, and viewport bounds when center or radius changes
  useEffect(() => {
    const map = mapRef.current;
    const radiusLayer = radiusLayerRef.current;
    if (!map || !radiusLayer) return;

    radiusLayer.clearLayers();

    const circle = L.circle([center.lat, center.lng], {
      radius: radiusKm * 1000,
      color: "#0f766e",
      weight: 2,
      opacity: 0.7,
      fillColor: "#0f766e",
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(radiusLayer);

    L.marker([center.lat, center.lng], {
      icon: createUserLocationIcon(isPreciseUserLocation),
      title: isPreciseUserLocation
        ? "Tu ubicación actual"
        : "Centro de búsqueda",
      alt: isPreciseUserLocation
        ? "Tu ubicación actual"
        : "Centro de búsqueda",
      interactive: false,
      zIndexOffset: 500,
    }).addTo(radiusLayer);

    const bounds = circle.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15, animate: true });
    }
  }, [center.lat, center.lng, radiusKm, isPreciseUserLocation]);

  // Update company markers whenever filtered companies or selection changes
  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    if (!markersLayer) return;

    markersLayer.clearLayers();

    companies.forEach((company) => {
      const isSelected = company.companyId === selectedCompanyId;
      const vacancyLabel =
        company.vacancies.length === 1
          ? "1 vacante disponible"
          : `${company.vacancies.length} vacantes disponibles`;

      const marker = L.marker([company.lat, company.lng], {
        icon: createCompanyPinIcon(company, isSelected),
        title: `${company.companyName} · ${vacancyLabel} (${company.distanceKm.toFixed(1)} km)`,
        alt: `${company.companyName} · ${vacancyLabel}`,
        zIndexOffset: isSelected ? 1000 : 100,
      });

      marker.on("click", () => {
        onSelectCompanyRef.current(company);
      });

      marker.addTo(markersLayer);
    });
  }, [companies, selectedCompanyId]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Mapa interactivo de empresas con vacantes cercanas"
      className="kanpro-location-map h-full w-full bg-muted/30 z-0"
    />
  );
}
