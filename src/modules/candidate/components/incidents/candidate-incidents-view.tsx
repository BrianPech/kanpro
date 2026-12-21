"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { ShieldAlert, CheckCircle2, Award } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { CandidateIncident } from "../../services/candidate-incidents";
import { respondToIncidentAction } from "../../actions/incidents";

const STATUS_LABELS: Record<string, string> = {
  pendiente: "Por revisar",
  por_aclarar: "Por aclarar",
  en_revision: "En revisión",
  aprobado: "Aplicada",
  rechazado: "Descartada",
  resuelto: "Resuelta",
};

interface CandidateIncidentsViewProps {
  initialIncidents: CandidateIncident[];
}

function IncidentCard({
  incident,
  onUpdated,
}: {
  incident: CandidateIncident;
  onUpdated: (incident: CandidateIncident) => void;
}) {
  const [statement, setStatement] = useState("");
  const [isPending, startTransition] = useTransition();

  const submit = (acknowledge: boolean) => {
    startTransition(async () => {
      const res = await respondToIncidentAction({
        incidentId: incident.id,
        acknowledge,
        statement: statement.trim() || undefined,
      });
      if (!res.success) {
        toast.error("No se pudo registrar tu respuesta", { description: res.error });
        return;
      }
      setStatement("");
      onUpdated(res.data);
      toast.success(acknowledge ? "Quedaste enterado" : "Descargo registrado");
    });
  };

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          {incident.isRecognition ? (
            <Award className="size-4 text-amber-700" aria-hidden />
          ) : (
            <ShieldAlert className="size-4 text-destructive" aria-hidden />
          )}
          <Badge variant="secondary" className="text-xs font-bold">
            {incident.categoryLabel}
          </Badge>
        </div>
        <Badge variant="outline" className="text-xs font-bold">
          Estatus: {STATUS_LABELS[incident.status] ?? incident.status}
        </Badge>
      </div>

      <div>
        <h3 className="text-base font-extrabold text-foreground">{incident.title}</h3>
        <p className="text-xs text-muted-foreground font-medium">{incident.incidentDate}</p>
      </div>
      <p className="text-sm text-foreground leading-relaxed">{incident.description}</p>

      {incident.resolutionNotes && (
        <p className="text-sm text-foreground">
          <strong>Resolución de RH:</strong> {incident.resolutionNotes}
        </p>
      )}

      {incident.acknowledgedAt && (
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <CheckCircle2 className="size-4" aria-hidden />
          Enterado el {incident.acknowledgedAt}
        </p>
      )}

      {incident.employeeStatement && (
        <div className="p-3 rounded-2xl bg-muted/40 border border-border/60 text-sm">
          <strong>Tu descargo{incident.employeeStatementAt ? ` (${incident.employeeStatementAt})` : ""}:</strong>{" "}
          {incident.employeeStatement}
        </div>
      )}

      {!incident.isRecognition &&
        incident.status !== "rechazado" &&
        incident.status !== "resuelto" &&
        incident.status !== "aprobado" && (
        <div className="space-y-2 pt-1">
          <label htmlFor={`descargo-${incident.id}`} className="text-sm font-bold text-foreground">
            Tu descargo (opcional)
          </label>
          <Textarea
            id={`descargo-${incident.id}`}
            value={statement}
            onChange={(e) => setStatement(e.target.value)}
            maxLength={2000}
            placeholder="Escribe tu versión de los hechos."
            disabled={isPending}
          />
          <div className="flex flex-col sm:flex-row gap-2">
            {!incident.acknowledgedAt && (
              <Button
                type="button"
                onClick={() => submit(true)}
                disabled={isPending}
                className="min-h-12 font-bold cursor-pointer"
              >
                Estoy enterado
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => submit(false)}
              disabled={isPending || !statement.trim()}
              className="min-h-12 font-bold cursor-pointer"
            >
              Enviar descargo
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function CandidateIncidentsView({ initialIncidents }: CandidateIncidentsViewProps) {
  const [incidents, setIncidents] = useState(initialIncidents);
  const [filter, setFilter] = useState<"all" | "incidents" | "recognitions">("all");

  const handleUpdated = (updated: CandidateIncident) =>
    setIncidents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));

  const filtered = incidents.filter((item) => {
    if (filter === "recognitions") return item.isRecognition;
    if (filter === "incidents") return !item.isRecognition;
    return true;
  });

  return (
    <div className="flex-grow min-h-full max-w-4xl mx-auto w-full space-y-5 pb-8">
      <header className="space-y-1">
        <h1 className="hidden md:flex text-2xl sm:text-3xl font-bold text-foreground tracking-tight items-center gap-2.5">
          <ShieldAlert className="size-6 text-primary shrink-0" aria-hidden />
          <span>Mis Incidencias</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Revisa actas, avisos disciplinarios o reconocimientos emitidos por Recursos Humanos y registra tu descargo.
        </p>
      </header>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {(
          [
            { id: "all", label: `Todas (${incidents.length})` },
            { id: "incidents", label: "Incidencias" },
            { id: "recognitions", label: "Reconocimientos" },
          ] as const
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`min-h-12 px-4 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
              filter === chip.id
                ? "bg-primary text-primary-foreground"
                : "bg-card hover:bg-muted text-muted-foreground hover:text-foreground border border-border"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center text-center space-y-4 py-12 px-4">
          <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <ShieldAlert className="size-7" aria-hidden />
          </div>
          <div className="space-y-1.5 max-w-sm">
            <h2 className="text-base font-bold text-foreground">
              Sin registros en esta categoría
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              No tienes incidencias ni reconocimientos registrados por ahora. Cuando RH genere uno, aparecerá aquí para tu revisión.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((incident) => (
            <IncidentCard key={incident.id} incident={incident} onUpdated={handleUpdated} />
          ))}
        </div>
      )}
    </div>
  );
}
