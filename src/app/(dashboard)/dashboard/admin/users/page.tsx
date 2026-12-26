import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Briefcase01Icon,
  Building03Icon,
  SecurityCheckIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getAdminUsersDirectory } from "@/modules/admin/services/admin-users.service";
import { UsersDataTable } from "@/modules/admin/components/users-data-table";

export const metadata = {
  title: "Directorio de Usuarios | K'anPro Admin",
  description:
    "Gestión segmentada de dueños de empresa, candidatos, empleados activos y administradores.",
};

export default async function AdminUsersPage() {
  await requireAdmin();
  const users = await getAdminUsersDirectory();

  const ownersCount = users.filter((u) => u.segment === "owner").length;
  const verifiedOwnersCount = users.filter(
    (u) => u.segment === "owner" && u.isVerified
  ).length;
  const candidatesCount = users.filter((u) => u.segment === "candidate").length;
  const employeesCount = users.filter((u) => u.segment === "employee").length;
  const adminsCount = users.filter((u) => u.segment === "admin").length;

  const kpiCards = [
    {
      label: "Dueños de empresa",
      value: ownersCount,
      subtitle: `${verifiedOwnersCount} con sello verificado`,
      icon: Building03Icon,
      href: "/dashboard/admin/verifications",
    },
    {
      label: "Candidatos",
      value: candidatesCount,
      subtitle: "Buscadores en bolsa de empleo",
      icon: UserGroupIcon,
      href: null,
    },
    {
      label: "Empleados activos",
      value: employeesCount,
      subtitle: "Vinculados a una empresa",
      icon: Briefcase01Icon,
      href: null,
    },
    {
      label: "Staff administrador",
      value: adminsCount,
      subtitle: "Equipo interno de plataforma",
      icon: SecurityCheckIcon,
      href: "/dashboard/admin/staff",
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-4 w-full pb-4">
      {/* Encabezado compacto */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[24px] sm:text-[28px] font-bold leading-[1.2] tracking-tight text-foreground">
            Directorio de usuarios
          </h1>
          <p className="text-[13px] font-normal leading-[18px] text-muted-foreground">
            Segmentación por tipo de cuenta: dueños de negocio, candidatos, empleados activos y equipo administrativo.
          </p>
        </div>

        <Link
          href="/dashboard/admin/staff"
          className="h-[36px] px-3 rounded-[8px] bg-card border border-control-border text-[13px] font-semibold text-foreground inline-flex items-center justify-center gap-1.5 hover:bg-accent transition-colors self-start sm:self-auto"
        >
          <span>Gestionar staff admin</span>
          <span>→</span>
        </Link>
      </div>

      {/* KPIs compactos */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {kpiCards.map((card) => {
          const content = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium leading-[16px] text-muted-foreground truncate">
                  {card.label}
                </span>
                <span className="size-[30px] rounded-[8px] bg-sidebar-accent text-link flex items-center justify-center shrink-0">
                  <HugeiconsIcon
                    icon={card.icon}
                    size={16}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </span>
              </div>
              <span className="text-[22px] sm:text-[24px] font-bold leading-[28px] text-foreground tabular-nums">
                {card.value.toLocaleString("es-MX")}
              </span>
              <span className="text-[11.5px] leading-[15px] text-muted-foreground truncate">
                {card.subtitle}
              </span>
            </>
          );

          return card.href ? (
            <Link
              key={card.label}
              href={card.href}
              className="bg-card border border-border rounded-[14px] px-3.5 py-3 flex flex-col gap-1.5 hover:border-control-border transition-colors"
            >
              {content}
            </Link>
          ) : (
            <div
              key={card.label}
              className="bg-card border border-border rounded-[14px] px-3.5 py-3 flex flex-col gap-1.5"
            >
              {content}
            </div>
          );
        })}
      </div>

      {/* Tabla segmentada compacta */}
      <UsersDataTable data={users} />
    </div>
  );
}
