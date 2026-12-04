"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Receipt,
  XCircle,
} from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "sonner";
import {
  downloadMyPayrollReceiptAction,
  sendMyPayrollReceiptByEmailAction,
} from "@/modules/candidate/actions/payroll";
import type { EmployeePortalPayrollReceipt } from "@/modules/candidate/services/candidate-payroll";

interface CandidatePayrollViewProps {
  receipts: EmployeePortalPayrollReceipt[];
  employeeName: string;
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
}: CandidatePayrollViewProps) {
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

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
        window.open(res.data.url, "_blank", "noopener,noreferrer");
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
    <div className="space-y-6 max-w-4xl mx-auto">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
          Mis recibos de nómina
        </h1>
        <p className="text-sm text-muted-foreground">
          Consulta y descarga tus comprobantes fiscales CFDI 4.0 de nómina, {employeeName}.
        </p>
      </header>

      {receipts.length === 0 ? (
        <Card className="p-8">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Receipt className="size-5" />
              </EmptyMedia>
              <EmptyTitle>Aún no tienes recibos disponibles</EmptyTitle>
              <EmptyDescription>
                Cuando tu empresa disperse y timbre tu nómina, aquí podrás descargar el PDF y XML oficial del SAT.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      ) : (
        <ul className="space-y-4" aria-label="Listado de recibos de nómina">
          {receipts.map((receipt) => {
            const pdfBusy = busyKey === `${receipt.itemId}:pdf`;
            const xmlBusy = busyKey === `${receipt.itemId}:xml`;
            const emailBusy = busyKey === `${receipt.itemId}:email`;
            const anyBusy = busyKey !== null;

            return (
              <li key={receipt.itemId}>
                <Card className="p-4 sm:p-5 space-y-4 border-border/70">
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

                    {receipt.cfdiQrCode && (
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
