"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Receipt,
  RotateCw,
  XCircle,
} from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  downloadMyPayrollReceiptAction,
  sendMyPayrollReceiptByEmailAction,
} from "@/modules/candidate/actions/payroll";
import type { EmployeePortalPayrollReceipt } from "@/modules/candidate/services/candidate-payroll";

interface CandidatePayrollViewProps {
  receipts: EmployeePortalPayrollReceipt[];
  employeeName: string;
  baseSalaryMonthly?: number | null;
  paymentFrequency?: string | null;
}

function formatMXN(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  }).format(amount);
}

function renderStatusBadge(status: EmployeePortalPayrollReceipt["cfdiStatus"]) {
  if (status === "timbrado") {
    return (
      <Badge variant="secondary" className="gap-1.5 text-xs font-medium text-foreground">
        <CheckCircle2 className="size-3.5 text-primary" aria-hidden="true" />
        <span>Timbrado SAT</span>
      </Badge>
    );
  }
  if (status === "cancelado") {
    return (
      <Badge variant="outline" className="gap-1.5 text-xs font-medium text-destructive border-destructive/40">
        <XCircle className="size-3.5" aria-hidden="true" />
        <span>Cancelado</span>
      </Badge>
    );
  }
  if (status === "error") {
    return (
      <Badge variant="outline" className="gap-1.5 text-xs font-medium text-destructive border-destructive/40">
        <XCircle className="size-3.5" aria-hidden="true" />
        <span>Error de timbrado</span>
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1.5 text-xs font-medium text-muted-foreground">
      <Clock className="size-3.5" aria-hidden="true" />
      <span>{status === "procesando" ? "En proceso SAT" : "Pendiente de timbre"}</span>
    </Badge>
  );
}

export function CandidatePayrollView({
  receipts,
  employeeName,
  baseSalaryMonthly = null,
  paymentFrequency = null,
}: CandidatePayrollViewProps) {
  const router = useRouter();
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [selectedYear, setSelectedYear] = React.useState<string>("all");

  const availableYears = React.useMemo(() => {
    const years = new Set<string>();
    for (const r of receipts) {
      const y = (r.payoutDate || r.endDate || "").slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [receipts]);

  const filteredReceipts = React.useMemo(() => {
    if (selectedYear === "all") return receipts;
    return receipts.filter((r) =>
      (r.payoutDate || r.endDate || "").startsWith(selectedYear)
    );
  }, [receipts, selectedYear]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    window.setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleDownload = async (itemId: string, format: "pdf" | "xml") => {
    const key = `${itemId}:${format}`;
    setBusyKey(key);
    try {
      const res = await downloadMyPayrollReceiptAction({ itemId, format });
      if (!res.success) {
        toast.error(`No se pudo descargar el ${format.toUpperCase()}`, {
          description: res.error,
        });
        return;
      }

      if (res.data.url) {
        const link = document.createElement("a");
        link.href = res.data.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.download = res.data.filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        toast.success(`Descarga ${format.toUpperCase()} iniciada`, {
          description: res.data.filename,
        });
        return;
      }

      if (res.data.inlineXml) {
        const blob = new Blob([res.data.inlineXml], {
          type: "application/xml;charset=utf-8",
        });
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = res.data.filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
        toast.success("XML descargado correctamente");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendEmail = async (itemId: string) => {
    const key = `${itemId}:email`;
    setBusyKey(key);
    try {
      const res = await sendMyPayrollReceiptByEmailAction({ itemId });
      if (!res.success) {
        toast.error("No se pudo enviar el recibo", { description: res.error });
        return;
      }
      toast.success("Recibo enviado a tu correo", {
        description: `Se envió el CFDI (PDF + XML) a ${res.data.email}.`,
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto w-full">
      {/* Header M3: sin duplicar título en móvil */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h1 className="hidden md:block text-2xl font-bold tracking-tight text-foreground">
            Recibos de Nómina
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Comprobantes fiscales CFDI 4.0 (PDF y XML) de {employeeName}.
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Actualizar recibos"
          className="size-12 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted shrink-0 cursor-pointer"
        >
          <RotateCw className={cn("size-5", isRefreshing && "animate-spin")} />
        </Button>
      </div>

      {/* Tarjeta M3 tonal compacta con compensación base */}
      {baseSalaryMonthly !== null && baseSalaryMonthly > 0 && (
        <div className="p-4 rounded-2xl border border-border bg-card grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-0.5">
            <span className="text-xs text-muted-foreground block">Sueldo base</span>
            <span className="text-lg font-bold font-mono text-foreground tabular-nums">
              {formatMXN(baseSalaryMonthly)}
            </span>
          </div>
          <div className="space-y-0.5">
            <span className="text-xs text-muted-foreground block">Periodicidad</span>
            <span className="text-base font-semibold text-foreground capitalize">
              {paymentFrequency || "Quincenal"}
            </span>
          </div>
          <div className="space-y-0.5 col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-border">
            <span className="text-xs text-muted-foreground block">Recibos disponibles</span>
            <span className="text-base font-semibold text-foreground">
              {receipts.length} {receipts.length === 1 ? "comprobante" : "comprobantes"}
            </span>
          </div>
        </div>
      )}

      {/* Filtro por año (solo cuando hay más de un año) */}
      {availableYears.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {["all", ...availableYears].map((year) => {
            const active = selectedYear === year;
            return (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                className={cn(
                  "min-h-12 px-4 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-card hover:bg-muted text-muted-foreground hover:text-foreground border border-border"
                )}
              >
                {year === "all" ? `Todos (${receipts.length})` : year}
              </button>
            );
          })}
        </div>
      )}

      {filteredReceipts.length === 0 ? (
        <div className="flex flex-col items-center text-center space-y-4 py-12 px-4">
          <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Receipt className="size-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-sm">
            <h2 className="text-base font-bold text-foreground">
              Aún no tienes recibos disponibles
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Cuando tu empresa disperse y timbre tu nómina, aquí podrás descargar el PDF y XML oficial del SAT.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="min-h-12 px-6 rounded-full text-sm font-semibold gap-2 cursor-pointer"
          >
            <RotateCw className={cn("size-4", isRefreshing && "animate-spin")} />
            <span>Comprobar nuevos recibos</span>
          </Button>
        </div>
      ) : (
        <ul className="space-y-3.5" aria-label="Listado de recibos de nómina">
          {filteredReceipts.map((receipt) => {
            const pdfBusy = busyKey === `${receipt.itemId}:pdf`;
            const xmlBusy = busyKey === `${receipt.itemId}:xml`;
            const emailBusy = busyKey === `${receipt.itemId}:email`;
            const anyBusy = busyKey !== null;

            return (
              <li key={receipt.itemId}>
                <Card className="p-4 sm:p-5 rounded-2xl space-y-4 border-border bg-card">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-semibold text-foreground">
                          {receipt.periodName}
                        </h2>
                        {renderStatusBadge(receipt.cfdiStatus)}
                        {receipt.payrollKind === "E" && (
                          <Badge variant="outline" className="text-xs">
                            Nómina extraordinaria
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {receipt.companyName} · Pago: {receipt.payoutDate} ({receipt.startDate} al{" "}
                        {receipt.endDate})
                      </p>
                      {receipt.cfdiUuid && (
                        <p className="text-xs font-mono text-muted-foreground break-all">
                          UUID: {receipt.cfdiUuid}
                        </p>
                      )}
                    </div>

                    <div className="sm:text-right shrink-0">
                      <span className="text-xs text-muted-foreground block">Neto pagado</span>
                      <span className="text-xl font-bold text-foreground tabular-nums">
                        {formatMXN(receipt.netPay)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3 text-xs tabular-nums">
                    <div>
                      <span className="text-muted-foreground block">Percepciones</span>
                      <span className="font-semibold text-foreground">
                        {formatMXN(receipt.totalPerceptions)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Deducciones</span>
                      <span className="font-semibold text-destructive">
                        -{formatMXN(receipt.totalDeductions)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Días pagados</span>
                      <span className="font-semibold text-foreground">{receipt.daysWorked}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="default"
                      disabled={anyBusy || !receipt.hasFacturapiPdf}
                      onClick={() => void handleDownload(receipt.itemId, "pdf")}
                      aria-label={`Descargar PDF oficial de ${receipt.periodName}`}
                      className="min-h-12 px-4 gap-2"
                    >
                      {pdfBusy ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <FileText className="size-4" aria-hidden="true" />
                      )}
                      <span>Descargar PDF</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      disabled={anyBusy || !receipt.hasXml}
                      onClick={() => void handleDownload(receipt.itemId, "xml")}
                      aria-label={`Descargar XML de ${receipt.periodName}`}
                      className="min-h-12 px-4 gap-2"
                    >
                      {xmlBusy ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Download className="size-4" aria-hidden="true" />
                      )}
                      <span>XML</span>
                    </Button>

                    {receipt.hasFacturapiPdf && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={anyBusy}
                        onClick={() => void handleSendEmail(receipt.itemId)}
                        aria-label={`Enviar por correo ${receipt.periodName}`}
                        className="min-h-12 px-4 gap-2"
                      >
                        {emailBusy ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Mail className="size-4" aria-hidden="true" />
                        )}
                        <span>Enviar a mi correo</span>
                      </Button>
                    )}

                    {receipt.cfdiQrCode && /^https?:\/\//i.test(receipt.cfdiQrCode) && (
                      <a
                        href={receipt.cfdiQrCode}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 min-h-12 px-3 text-xs font-medium text-primary hover:underline"
                      >
                        <span>Verificar SAT</span>
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
