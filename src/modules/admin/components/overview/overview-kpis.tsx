import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowDownRight01Icon,
  ArrowUpRight01Icon,
  Briefcase01Icon,
  Building03Icon,
  FileAttachmentIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  KpiMetric,
  SectionResult,
} from "@/modules/admin/services/admin-overview.service";

interface OverviewKpisProps {
  kpis: SectionResult<KpiMetric[]>;
  windowLabel: string;
}

const KPI_META = {
  companies: {
    label: "Empresas registradas",
    scopeNote: "Acumulado histórico",
    periodPrefix: "nuevas en periodo",
    icon: Building03Icon,
    href: "/dashboard/admin/users",
    linkLabel: "Ver directorio",
  },
  users: {
    label: "Usuarios registrados",
    scopeNote: "Acumulado histórico",
    periodPrefix: "nuevos en periodo",
    icon: UserGroupIcon,
    href: "/dashboard/admin/users",
    linkLabel: "Gestionar usuarios",
  },
  vacancies: {
    label: "Vacantes activas",
    scopeNote: "Publicadas actualmente",
    periodPrefix: "publicadas en periodo",
    icon: Briefcase01Icon,
    href: "/dashboard/admin/reports",
    linkLabel: "Moderación",
  },
  applications: {
    label: "Postulaciones",
    scopeNote: "Acumulado histórico",
    periodPrefix: "recibidas en periodo",
    icon: FileAttachmentIcon,
    href: null,
    linkLabel: null,
  },
} as const;

const numberFormatter = new Intl.NumberFormat("es-MX");

function DeltaBadge({ deltaPercent }: { deltaPercent: number | null }) {
  if (deltaPercent === null) {
    return (
      <Badge variant="secondary" className="tabular-nums font-medium">
        Nuevo
      </Badge>
    );
  }

  if (deltaPercent === 0) {
    return (
      <Badge variant="secondary" className="tabular-nums font-medium">
        0 % vs. anterior
      </Badge>
    );
  }

  const isPositive = deltaPercent > 0;

  return (
    <Badge
      variant="outline"
      className={
        isPositive
          ? "border-transparent bg-success text-success-foreground tabular-nums font-medium"
          : "border-transparent bg-error text-error-foreground tabular-nums font-medium"
      }
    >
      <HugeiconsIcon
        icon={isPositive ? ArrowUpRight01Icon : ArrowDownRight01Icon}
        strokeWidth={2}
      />
      <span>
        {isPositive ? `+${deltaPercent}%` : `${deltaPercent}%`}
      </span>
    </Badge>
  );
}

export function OverviewKpis({ kpis, windowLabel }: OverviewKpisProps) {
  if (kpis.error) {
    return (
      <Alert variant="destructive">
        <HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
        <AlertTitle>Indicadores no disponibles</AlertTitle>
        <AlertDescription>{kpis.error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <section aria-label="Indicadores generales">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.data.map((kpi) => {
          const meta = KPI_META[kpi.id];
          return (
            <Card key={kpi.id} className="gap-3 py-4">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {meta.label}
                </CardTitle>
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <HugeiconsIcon icon={meta.icon} strokeWidth={1.8} />
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                    {numberFormatter.format(kpi.total)}
                  </span>
                  <DeltaBadge deltaPercent={kpi.deltaPercent} />
                </div>

                <p className="text-xs text-muted-foreground">
                  {meta.scopeNote}
                  {kpi.breakdown
                    ? ` (${numberFormatter.format(kpi.breakdown.candidates)} candidatos, ${numberFormatter.format(kpi.breakdown.companies)} empresas)`
                    : ""}
                </p>
              </CardContent>

              <CardFooter className="flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs">
                <span
                  className="truncate text-muted-foreground tabular-nums"
                  title={windowLabel}
                >
                  <strong className="font-medium text-foreground">
                    +{numberFormatter.format(kpi.periodCount)}
                  </strong>{" "}
                  {meta.periodPrefix}
                </span>

                {meta.href && meta.linkLabel && (
                  <Link
                    href={meta.href}
                    className="shrink-0 font-medium text-link hover:underline"
                  >
                    {meta.linkLabel}
                  </Link>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
