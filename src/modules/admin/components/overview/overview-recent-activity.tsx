import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  Briefcase01Icon,
  Building03Icon,
  CheckmarkBadge01Icon,
  Clock01Icon,
  FileValidationIcon,
  SecurityCheckIcon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import type {
  RecentActivityItem,
  SectionResult,
} from "@/modules/admin/services/admin-overview.service";

interface OverviewRecentActivityProps {
  recentActivity: SectionResult<RecentActivityItem[]>;
}

const EVENT_ICONS = {
  company_registered: Building03Icon,
  candidate_registered: UserAdd01Icon,
  vacancy_published: Briefcase01Icon,
  verification_requested: CheckmarkBadge01Icon,
  report_resolved: FileValidationIcon,
  admin_action: SecurityCheckIcon,
} as const;

function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function OverviewRecentActivity({
  recentActivity,
}: OverviewRecentActivityProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Actividad reciente</CardTitle>
        <CardDescription>
          Últimos acontecimientos registrados en la plataforma
        </CardDescription>
      </CardHeader>

      <CardContent>
        {recentActivity.error ? (
          <Alert variant="destructive">
            <HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
            <AlertTitle>Actividad no disponible</AlertTitle>
            <AlertDescription>{recentActivity.error}</AlertDescription>
          </Alert>
        ) : recentActivity.data.length === 0 ? (
          <Empty className="border border-dashed py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={Clock01Icon} strokeWidth={1.8} />
              </EmptyMedia>
              <EmptyTitle>Todavía no hay actividad registrada</EmptyTitle>
              <EmptyDescription>
                Los nuevos registros, vacantes, verificaciones y acciones
                administrativas aparecerán aquí en cuanto ocurran.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ol className="flex flex-col">
            {recentActivity.data.map((event, index) => {
              const Icon = EVENT_ICONS[event.type];
              return (
                <li key={event.id} className="flex flex-col">
                  {index > 0 && <Separator className="my-2.5" />}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <HugeiconsIcon icon={Icon} strokeWidth={1.8} />
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary" className="font-normal">
                            {event.typeLabel}
                          </Badge>
                          {event.href ? (
                            <Link
                              href={event.href}
                              className="truncate text-sm font-medium text-foreground hover:text-link hover:underline"
                            >
                              {event.entity}
                            </Link>
                          ) : (
                            <span className="truncate text-sm font-medium text-foreground">
                              {event.entity}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {event.description}
                          {event.actor ? ` — Responsable: ${event.actor}` : ""}
                        </p>
                      </div>
                    </div>

                    <time
                      dateTime={event.timestamp}
                      className="shrink-0 text-xs text-muted-foreground tabular-nums"
                    >
                      {formatEventDate(event.timestamp)}
                    </time>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
