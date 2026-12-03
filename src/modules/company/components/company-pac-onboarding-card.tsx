"use client";

import * as React from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  getCompanyPacConfigAction,
  provisionFacturapiOrgAction,
  switchCompanyPacEnvironmentAction,
  syncFacturapiOrgStatusAction,
  uploadCompanyCsdAction,
} from "../actions/pac-multi-rfc";
import type { CompanyPacPublicConfig } from "../services/facturapi-multi-rfc.service";

interface CompanyPacOnboardingCardProps {
  legalName: string;
  companyName: string;
  fiscalRegimeCode: string;
  fiscalZip: string;
}

const CSD_STATUS_LABELS: Record<CompanyPacPublicConfig["csdStatus"], string> = {
  pending: "CSD pendiente",
  uploaded: "CSD cargado (falta Carta Manifiesto)",
  verified: "Listo para producción (Live)",
  expired: "CSD vencido",
};

export function CompanyPacOnboardingCard({
  legalName,
  companyName,
  fiscalRegimeCode,
  fiscalZip,
}: CompanyPacOnboardingCardProps) {
  const [config, setConfig] = React.useState<CompanyPacPublicConfig | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isProvisioning, setIsProvisioning] = React.useState(false);
  const [isUploadingCsd, setIsUploadingCsd] = React.useState(false);
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [isSwitchingEnv, setIsSwitchingEnv] = React.useState(false);

  const [cerFile, setCerFile] = React.useState<File | null>(null);
  const [keyFile, setKeyFile] = React.useState<File | null>(null);
  const [csdPassword, setCsdPassword] = React.useState("");

  React.useEffect(() => {
    let active = true;
    void getCompanyPacConfigAction().then((res) => {
      if (!active) return;
      if (res.success) {
        setConfig(res.data);
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleProvision = async () => {
    setIsProvisioning(true);
    try {
      const res = await provisionFacturapiOrgAction({
        legalName: legalName || companyName,
        commercialName: companyName || legalName,
        fiscalRegimeCode: fiscalRegimeCode || "601",
        fiscalZip,
      });
      if (!res.success) {
        toast.error("No se pudo aprovisionar la organización", { description: res.error });
        return;
      }
      setConfig(res.data);
      toast.success("Organización Facturapi Multi-RFC lista", {
        description: `ID: ${res.data.facturapiOrganizationId} (Ambiente Test activo).`,
      });
    } finally {
      setIsProvisioning(false);
    }
  };

  const handleUploadCsd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cerFile || !keyFile || !csdPassword.trim()) {
      toast.error("Campos incompletos", {
        description: "Adjunta tu archivo .cer, tu archivo .key y la contraseña del CSD.",
      });
      return;
    }

    setIsUploadingCsd(true);
    try {
      const formData = new FormData();
      formData.append("cerFile", cerFile);
      formData.append("keyFile", keyFile);
      formData.append("password", csdPassword);

      const res = await uploadCompanyCsdAction(formData);
      if (!res.success) {
        toast.error("Error al subir CSD", { description: res.error });
        return;
      }
      setConfig(res.data);
      setCerFile(null);
      setKeyFile(null);
      setCsdPassword("");
      toast.success("Certificado CSD cargado en Facturapi", {
        description:
          res.data.csdStatus === "verified"
            ? "Tu organización ya está verificada y lista para producción."
            : "Ahora firma la Carta Manifiesto y sincroniza el estatus.",
      });
    } finally {
      setIsUploadingCsd(false);
    }
  };

  const handleSyncStatus = async () => {
    setIsSyncing(true);
    try {
      const res = await syncFacturapiOrgStatusAction();
      if (!res.success) {
        toast.error("Error al sincronizar estatus", { description: res.error });
        return;
      }
      setConfig(res.data);
      toast.success("Estatus sincronizado con Facturapi", {
        description: CSD_STATUS_LABELS[res.data.csdStatus],
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSwitchEnvironment = async (environment: "test" | "live") => {
    setIsSwitchingEnv(true);
    try {
      const res = await switchCompanyPacEnvironmentAction({ environment });
      if (!res.success) {
        toast.error("No se pudo cambiar de ambiente", { description: res.error });
        return;
      }
      setConfig(res.data);
      toast.success(
        environment === "live"
          ? "Producción (Live) activada para esta empresa"
          : "Ambiente de Pruebas (Test) activado"
      );
    } finally {
      setIsSwitchingEnv(false);
    }
  };

  return (
    <section className="rounded-[16px] border border-border bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldCheck className="size-4 text-primary" />
            <h2 className="text-[15px] font-semibold text-foreground">
              Timbrado CFDI 4.0 — Facturapi Multi-RFC
            </h2>
            {config?.facturapiOrganizationId && (
              <Badge variant={config.environment === "live" ? "default" : "secondary"}>
                {config.environment === "live" ? "Producción (Live)" : "Pruebas (Test)"}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Configura tu propia organización emisora, sube tu CSD (.cer/.key) y firma la Carta Manifiesto para timbrar nómina con el RFC de esta empresa.
          </p>
        </div>

        {config?.facturapiOrganizationId ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSyncing}
            onClick={handleSyncStatus}
            className="gap-1.5 shrink-0"
          >
            {isSyncing ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            <span>Sincronizar estatus</span>
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={isLoading || isProvisioning || !fiscalZip}
            onClick={handleProvision}
            className="gap-1.5 shrink-0"
          >
            {isProvisioning ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
            <span>Crear organización Facturapi</span>
          </Button>
        )}
      </div>

      {!fiscalZip && !config?.facturapiOrganizationId && (
        <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border p-3">
          Guarda primero el <strong>Código postal fiscal</strong> y el <strong>Régimen fiscal SAT</strong> de tu empresa arriba para habilitar el alta de la organización en Facturapi.
        </p>
      )}

      {config?.facturapiOrganizationId && (
        <div className="space-y-4 pt-2 border-t border-border/60">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-0.5">
              <span className="text-muted-foreground block">Organización Facturapi</span>
              <span className="font-mono font-medium text-foreground break-all">
                {config.facturapiOrganizationId}
              </span>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-0.5">
              <span className="text-muted-foreground block">Estado CSD / Manifiesto</span>
              <span className="font-medium text-foreground flex items-center gap-1">
                {config.csdStatus === "verified" && (
                  <CheckCircle2 className="size-3.5 text-primary shrink-0" />
                )}
                {CSD_STATUS_LABELS[config.csdStatus]}
              </span>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-0.5">
              <span className="text-muted-foreground block">Vigencia CSD</span>
              <span className="font-mono text-foreground">
                {config.csdValidUntil ? config.csdValidUntil.slice(0, 10) : "Sin cargar"}
              </span>
            </div>
          </div>

          {/* Subir CSD (.cer + .key + password) */}
          <form onSubmit={handleUploadCsd} className="rounded-xl border border-border/60 p-4 space-y-3">
            <p className="text-xs font-semibold text-foreground">
              1. Cargar Certificado de Sello Digital (CSD del SAT)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="csd_cer" className="text-xs">
                  Archivo .cer
                </Label>
                <Input
                  id="csd_cer"
                  type="file"
                  accept=".cer"
                  disabled={isUploadingCsd}
                  onChange={(e) => setCerFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="csd_key" className="text-xs">
                  Archivo .key
                </Label>
                <Input
                  id="csd_key"
                  type="file"
                  accept=".key"
                  disabled={isUploadingCsd}
                  onChange={(e) => setKeyFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="csd_pass" className="text-xs">
                  Contraseña de la llave
                </Label>
                <Input
                  id="csd_pass"
                  type="password"
                  value={csdPassword}
                  disabled={isUploadingCsd}
                  onChange={(e) => setCsdPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href="https://www.facturapi.io/manifiesto"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>2. Firmar Carta Manifiesto en Facturapi</span>
                <ExternalLink className="size-3" />
              </a>

              <Button type="submit" size="sm" variant="outline" disabled={isUploadingCsd} className="gap-1.5">
                {isUploadingCsd ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                <span>Subir CSD</span>
              </Button>
            </div>
          </form>

          {/* Selector de ambiente */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-muted-foreground">
              3. Ambiente activo para timbrado de esta empresa:
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={config.environment === "test" ? "default" : "outline"}
                disabled={isSwitchingEnv || config.environment === "test"}
                onClick={() => handleSwitchEnvironment("test")}
              >
                Pruebas (Test)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={config.environment === "live" ? "default" : "outline"}
                disabled={
                  isSwitchingEnv || config.environment === "live" || config.csdStatus !== "verified"
                }
                onClick={() => handleSwitchEnvironment("live")}
              >
                Producción (Live)
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
