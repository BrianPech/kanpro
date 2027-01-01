"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowLeft01Icon,
  FilterHorizontalIcon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { OpsUserAvatar } from "./ops-user-avatar";

export type OpsToolbarTitleKey =
  | "home"
  | "companies"
  | "users"
  | "moderation"
  | "settings"
  | "password"
  | "twoFactor"
  | "sessions"
  | "maintenance"
  | "companyRegistration"
  | "categories"
  | "companyDetail"
  | "userDetail"
  | "moderationDetail"
  | "detail";

export interface OpsToolbarConfig {
  variant: "root" | "detail";
  titleKey: OpsToolbarTitleKey;
  rightAction: "avatar" | "filter" | "menu" | "add" | "none";
  backHref?: string;
}

const ROOT_ROUTES: Record<string, OpsToolbarConfig> = {
  "/ops": {
    variant: "root",
    titleKey: "home",
    rightAction: "avatar",
  },
  "/ops/companies": {
    variant: "root",
    titleKey: "companies",
    rightAction: "filter",
  },
  "/ops/users": {
    variant: "root",
    titleKey: "users",
    rightAction: "filter",
  },
  "/ops/moderation": {
    variant: "root",
    titleKey: "moderation",
    rightAction: "filter",
  },
  "/ops/settings": {
    variant: "detail",
    titleKey: "settings",
    rightAction: "none",
    backHref: "/ops",
  },
  "/ops/settings/password": {
    variant: "detail",
    titleKey: "password",
    rightAction: "none",
    backHref: "/ops/settings",
  },
  "/ops/settings/two-factor": {
    variant: "detail",
    titleKey: "twoFactor",
    rightAction: "none",
    backHref: "/ops/settings",
  },
  "/ops/settings/sessions": {
    variant: "detail",
    titleKey: "sessions",
    rightAction: "none",
    backHref: "/ops/settings",
  },
  "/ops/settings/maintenance": {
    variant: "detail",
    titleKey: "maintenance",
    rightAction: "none",
    backHref: "/ops/settings",
  },
  "/ops/settings/company-registration": {
    variant: "detail",
    titleKey: "companyRegistration",
    rightAction: "none",
    backHref: "/ops/settings",
  },
  "/ops/settings/categories": {
    variant: "detail",
    titleKey: "categories",
    rightAction: "add",
    backHref: "/ops/settings",
  },
};

const DETAIL_SECTIONS: ReadonlyArray<{
  prefix: string;
  titleKey: OpsToolbarTitleKey;
  backHref: string;
}> = [
  {
    prefix: "/ops/companies/",
    titleKey: "companyDetail",
    backHref: "/ops/companies",
  },
  { prefix: "/ops/users/", titleKey: "userDetail", backHref: "/ops/users" },
  {
    prefix: "/ops/moderation/",
    titleKey: "moderationDetail",
    backHref: "/ops/moderation",
  },
];

export function resolveOpsToolbarConfig(pathname: string): OpsToolbarConfig {
  const normalized =
    pathname.endsWith("/") && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;

  const rootMatch = ROOT_ROUTES[normalized];
  if (rootMatch) return rootMatch;

  const detailMatch = DETAIL_SECTIONS.find((section) =>
    normalized.startsWith(section.prefix)
  );

  return {
    variant: "detail",
    titleKey: detailMatch?.titleKey ?? "detail",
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
  const t = useTranslations("ops.toolbar");
  const config = resolveOpsToolbarConfig(pathname);
  const title = t(config.titleKey);
  const isRoot = config.variant === "root";

  const largeTitleRef = React.useRef<HTMLDivElement | null>(null);
  const [isLargeTitleHidden, setIsLargeTitleHidden] = React.useState(false);

  React.useEffect(() => {
    const target = largeTitleRef.current;
    if (!isRoot || !target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsLargeTitleHidden(!entry.isIntersecting);
      },
      { rootMargin: "-16px 0px 0px 0px", threshold: 0 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [isRoot, pathname]);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(config.backHref ?? "/ops");
  };

  const rightActionNode = (
    <>
      {config.rightAction === "avatar" ? (
        <OpsUserAvatar
          name={userName}
          email={userEmail}
          avatarUrl={userAvatarUrl}
        />
      ) : null}

      {config.rightAction === "filter" ? (
        <button
          type="button"
          onClick={() => {
            if (pathname === "/ops/companies") {
              window.dispatchEvent(new CustomEvent("ops:companies-open-filter"));
            }
          }}
          aria-label={t("filter", { section: title.toLowerCase() })}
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
          aria-label={t("moreOptions")}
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

      {config.rightAction === "add" ? (
        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("ops:categories-open-create"))
          }
          aria-label={t("addCategory")}
          className="inline-flex size-12 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <HugeiconsIcon
            icon={Add01Icon}
            size={22}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>
      ) : null}
    </>
  );

  if (isRoot) {
    return (
      <>
        {/* Fila superior con título grande alineado a la izquierda y acción derecha (se desplaza con el contenido) */}
        <div
          ref={largeTitleRef}
          className="mx-auto flex h-16 w-full max-w-5xl shrink-0 items-center justify-between gap-3 px-4 sm:px-6 pt-[env(safe-area-inset-top,0px)] select-none"
        >
          <p className="truncate text-[32px] font-bold leading-9 tracking-tight text-foreground">
            {title}
          </p>
          <div className="flex shrink-0 items-center -mr-1.5">
            {rightActionNode}
          </div>
        </div>

        {/* Barra compacta fija que aparece al hacer scroll hacia abajo */}
        <header
          aria-hidden={!isLargeTitleHidden}
          className={cn(
            "fixed top-0 inset-x-0 z-30 w-full bg-background border-b border-border/70 pt-[env(safe-area-inset-top,0px)] select-none transition-all duration-150",
            isLargeTitleHidden
              ? "opacity-100 translate-y-0 pointer-events-auto"
              : "opacity-0 -translate-y-2 pointer-events-none"
          )}
        >
          <div className="mx-auto grid h-14 w-full max-w-5xl grid-cols-[48px_1fr_48px] items-center gap-2 px-4 sm:px-6">
            <div />
            <span className="truncate text-center text-[17px] font-semibold leading-6 tracking-tight text-foreground">
              {title}
            </span>
            <div className="flex items-center justify-end -mr-1.5">
              {rightActionNode}
            </div>
          </div>
        </header>
      </>
    );
  }

  return (
    <header className="sticky top-0 z-30 w-full shrink-0 bg-background pt-[env(safe-area-inset-top,0px)] select-none">
      <div className="mx-auto grid h-14 w-full max-w-5xl grid-cols-[48px_1fr_48px] items-center gap-2 px-4 sm:px-6">
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t("back")}
            className="-ml-2 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={22}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        </div>

        <span className="truncate text-center text-[17px] font-semibold leading-6 tracking-tight text-foreground">
          {title}
        </span>

        <div className="flex items-center justify-end -mr-1.5">
          {rightActionNode}
        </div>
      </div>
    </header>
  );
}
