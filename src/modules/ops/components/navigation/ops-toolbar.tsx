"use client";

import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  FilterHorizontalIcon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { OpsUserAvatar } from "./ops-user-avatar";

export interface OpsToolbarConfig {
  variant: "root" | "detail";
  title: string;
  rightAction: "avatar" | "filter" | "menu";
  backHref?: string;
}

const ROOT_ROUTES: Record<string, OpsToolbarConfig> = {
  "/ops": {
    variant: "root",
    title: "Inicio",
    rightAction: "avatar",
  },
  "/ops/companies": {
    variant: "root",
    title: "Empresas",
    rightAction: "filter",
  },
  "/ops/users": {
    variant: "root",
    title: "Usuarios",
    rightAction: "filter",
  },
  "/ops/moderation": {
    variant: "root",
    title: "Moderación",
    rightAction: "filter",
  },
};

const DETAIL_SECTIONS: ReadonlyArray<{
  prefix: string;
  title: string;
  backHref: string;
}> = [
  { prefix: "/ops/companies/", title: "Empresa", backHref: "/ops/companies" },
  { prefix: "/ops/users/", title: "Usuario", backHref: "/ops/users" },
  { prefix: "/ops/moderation/", title: "Caso", backHref: "/ops/moderation" },
];

export function resolveOpsToolbarConfig(pathname: string): OpsToolbarConfig {
  const normalized = pathname.endsWith("/") && pathname.length > 1
    ? pathname.slice(0, -1)
    : pathname;

  const rootMatch = ROOT_ROUTES[normalized];
  if (rootMatch) return rootMatch;

  const detailMatch = DETAIL_SECTIONS.find((section) =>
    normalized.startsWith(section.prefix)
  );

  return {
    variant: "detail",
    title: detailMatch?.title ?? "Detalle",
    rightAction: "menu",
    backHref: detailMatch?.backHref ?? "/ops",
  };
}

export interface OpsToolbarProps {
  userName: string;
  userEmail?: string | null;
  userAvatarUrl?: string | null;
}

export function OpsToolbar({
  userName,
  userEmail,
  userAvatarUrl,
}: OpsToolbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const config = resolveOpsToolbarConfig(pathname);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(config.backHref ?? "/ops");
  };

  return (
    <header className="sticky top-0 z-30 w-full shrink-0 bg-background/95 backdrop-blur-md pt-[env(safe-area-inset-top,0px)] select-none">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-1">
          {config.variant === "detail" ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Regresar"
              className="-ml-2 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <HugeiconsIcon
                icon={ArrowLeft01Icon}
                size={22}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          ) : null}

          <span
            className={cn(
              "truncate text-foreground",
              config.variant === "root"
                ? "text-2xl font-bold leading-8 tracking-tight"
                : "text-[17px] font-semibold leading-6 tracking-tight"
            )}
          >
            {config.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center -mr-1.5">
          {config.rightAction === "avatar" ? (
            <OpsUserAvatar
              name={userName}
              email={userEmail}
              avatarUrl={userAvatarUrl}
            />
          ) : null}

          {config.rightAction === "filter" ? (
            // shortcut: sin drawer de filtros aún; conectar cuando existan listados reales
            <button
              type="button"
              aria-label={`Filtrar ${config.title.toLowerCase()}`}
              className="inline-flex size-12 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <HugeiconsIcon
                icon={FilterHorizontalIcon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          ) : null}

          {config.rightAction === "menu" ? (
            // shortcut: sin acciones de detalle aún; conectar con menú contextual por entidad
            <button
              type="button"
              aria-label="Más opciones"
              className="inline-flex size-12 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <HugeiconsIcon
                icon={MoreHorizontalIcon}
                size={20}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
