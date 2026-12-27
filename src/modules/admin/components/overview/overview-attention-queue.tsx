import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  AlertCircleIcon,
  CheckmarkBadge01Icon,
  CheckmarkCircle02Icon,
  CustomerService01Icon,
  Shield01Icon,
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
import { Separator } from "@/components/ui/separator";
import type {
  AttentionQueueCategory,
  SectionResult,
} from "@/modules/admin/services/admin-overview.service";

interface OverviewAttentionQueueProps {
  attention: SectionResult<AttentionQueueCategory[]>;
}

const CATEGORY_ICONS = {
  verifications: CheckmarkBadge01Icon,
  reports: Alert02Icon,
  tickets: CustomerService01Icon,
  alerts: Shield01Icon,
} as const;

function formatRelativeDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function OverviewAttentionQueue({
  attention,
}: OverviewAttentionQueueProps) {
  if (attention.error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Pendientes de atención</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
            <AlertTitle>Bandeja no disponible</AlertTitle>
            <AlertDescription>{attention.error}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const totalPending = attention.data.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <CardTitle>Pendientes de atención</CardTitle>
          <CardDescription>
            Asuntos que requieren intervención administrativa
          </CardDescription>
        </div>
        <Badge
          variant={totalPending > 0 ? "outline" : "secondary"}
          className={
            totalPending > 0
              ? "border-transparent bg-warning text-warning-foreground tabular-nums"
              : "tabular-nums"
          }
        >
          {totalPending}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {attention.data.map((category, index) => {
          const Icon = CATEGORY_ICONS[category.id];
          const hasPending = category.count > 0;

          return (
            <div key={category.id} className="flex flex-col gap-2">
              {index > 0 && <Separator />}

              <Link
                href={category.href}
                className="group flex items-start justify-between gap-3 rounded-lg py-1 transition-colors hover:text-link"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground group-hover:text-foreground">
                    <HugeiconsIcon icon={Icon} strokeWidth={1.8} />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium text-foreground group-hover:text-link">
                      {category.label}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {category.description}
                    </span>
                  </div>
                </div>

                <Badge
                  variant={hasPending ? "outline" : "secondary"}
                  className={
                    hasPending
                      ? "shrink-0 border-transparent bg-warning text-warning-foreground tabular-nums"
                      : "shrink-0 tabular-nums"
                  }
                >
                  {category.count}
                </Badge>
              </Link>

              {category.recentItems.length > 0 && (
                <ul className="ml-9 flex flex-col gap-1 border-l border-border pl-3">
                  {category.recentItems.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className="flex items-center justify-between gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <span className="truncate">{item.title}</span>
                        {item.createdAt && (
                          <span className="shrink-0 tabular-nums">
                            {formatRelativeDate(item.createdAt)}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}

        {totalPending === 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={1.8} />
            <span>No hay elementos pendientes de revisión en este momento.</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
