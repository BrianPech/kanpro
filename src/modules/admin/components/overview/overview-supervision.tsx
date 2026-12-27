import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  AlertCircleIcon,
  Briefcase01Icon,
  Building03Icon,
  CheckmarkBadge01Icon,
  CheckmarkCircle02Icon,
  CustomerService01Icon,
  InformationCircleIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type { AdminPermissionKey } from "@/modules/admin/types/staff";
import type {
  SectionResult,
  SupervisionAlertItem,
} from "@/modules/admin/services/admin-overview.service";

interface OverviewSupervisionProps {
  supervision: SectionResult<SupervisionAlertItem[]>;
  permissions: AdminPermissionKey[];
  isSuperAdmin: boolean;
}

const SEVERITY_META = {
  critical: {
    label: "Crítico",
    badgeClass: "border-transparent bg-error text-error-foreground",
    icon: AlertCircleIcon,
  },
  warning: {
    label: "Atención",
    badgeClass: "border-transparent bg-warning text-warning-foreground",
    icon: Alert02Icon,
  },
  info: {
    label: "Registro",
    badgeClass: "border-transparent bg-info text-info-foreground",
    icon: InformationCircleIcon,
  },
} as const;

interface QuickActionConfig {
  id: string;
  label: string;
  href: string | null;
  icon: typeof Building03Icon;
  requiredPermission: AdminPermissionKey;
}

const QUICK_ACTIONS: QuickActionConfig[] = [
  {
    id: "companies",
    label: "Empresas",
    href: null,
    icon: Building03Icon,
    requiredPermission: "manage_companies",
  },
  {
    id: "users",
    label: "Usuarios y candidatos",
    href: "/dashboard/admin/users",
    icon: UserGroupIcon,
    requiredPermission: "manage_users",
  },
  {
    id: "vacancies",
    label: "Vacantes",
    href: null,
    icon: Briefcase01Icon,
    requiredPermission: "manage_vacancies",
  },
  {
    id: "verifications",
    label: "Verificaciones",
    href: "/dashboard/admin/verifications",
    icon: CheckmarkBadge01Icon,
    requiredPermission: "verify_documents",
  },
  {
    id: "reports",
    label: "Reportes y moderación",
    href: "/dashboard/admin/reports",
    icon: Alert02Icon,
    requiredPermission: "manage_vacancies",
  },
  {
    id: "support",
    label: "Soporte",
    href: "/dashboard/admin/support",
    icon: CustomerService01Icon,
    requiredPermission: "manage_users",
  },
];

function formatAlertTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function OverviewSupervision({
  supervision,
  permissions,
  isSuperAdmin,
}: OverviewSupervisionProps) {
  const permissionSet = new Set(permissions);
  const allowedActions = QUICK_ACTIONS.filter(
    (action) => isSuperAdmin || permissionSet.has(action.requiredPermission)
  );

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Alertas y supervisión</CardTitle>
          <CardDescription>
            Incidencias verificables de integraciones, cumplimiento y seguridad
          </CardDescription>
        </CardHeader>

        <CardContent>
          {supervision.error ? (
            <Alert variant="destructive">
              <HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
              <AlertTitle>Supervisión no disponible</AlertTitle>
              <AlertDescription>{supervision.error}</AlertDescription>
            </Alert>
          ) : supervision.data.length === 0 ? (
            <Empty className="border border-dashed py-6">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={1.8} />
                </EmptyMedia>
                <EmptyTitle>Sin alertas registradas</EmptyTitle>
                <EmptyDescription>
                  No se detectaron fallos de timbrado, tickets urgentes ni
                  solicitudes ARCO abiertas.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {supervision.data.map((item) => {
                const meta = SEVERITY_META[item.severity];
                const content = (
                  <div className="flex flex-col gap-1.5 rounded-lg border border-border p-3 transition-colors hover:bg-muted/40">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className={meta.badgeClass}>
                        <HugeiconsIcon icon={meta.icon} strokeWidth={2} />
                        {meta.label}
                      </Badge>
                      {item.timestamp && (
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatAlertTime(item.timestamp)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                );

                return (
                  <li key={item.id}>
                    {item.href ? (
                      <Link href={item.href} className="block">
                        {content}
                      </Link>
                    ) : (
                      content
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {allowedActions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Accesos rápidos</CardTitle>
            <CardDescription>
              Herramientas administrativas disponibles según tus permisos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {allowedActions.map((action) =>
                action.href ? (
                  <Button
                    key={action.id}
                    variant="outline"
                    className="justify-start"
                    render={<Link href={action.href} />}
                  >
                    <HugeiconsIcon
                      icon={action.icon}
                      strokeWidth={1.8}
                      data-icon="inline-start"
                    />
                    <span className="truncate">{action.label}</span>
                  </Button>
                ) : (
                  <Button
                    key={action.id}
                    type="button"
                    variant="outline"
                    disabled
                    title="Módulo dedicado en preparación"
                    className="justify-start"
                  >
                    <HugeiconsIcon
                      icon={action.icon}
                      strokeWidth={1.8}
                      data-icon="inline-start"
                    />
                    <span className="truncate">{action.label}</span>
                  </Button>
                )
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
