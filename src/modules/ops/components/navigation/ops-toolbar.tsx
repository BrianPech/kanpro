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
  | "errors"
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
    rightAction: "none",
  },
  "/ops/moderation": {
    variant: "root",
    titleKey: "moderation",
    rightAction: "none",
  },
  "/ops/errors": {
    variant: "detail",
    titleKey: "errors",
    rightAction: "none",
    backHref: "/ops",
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

  const isModerationDetail = normalized.startsWith("/ops/moderation/");

  return {
    variant: "detail",
    titleKey: detailMatch?.titleKey ?? "detail",
    rightAction: isModerationDetail ? "none" : "menu",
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

  const sentinelRef = React.useRef<HTMLDivElement | null>(null);
  const [isScrolled, setIsScrolled] = React.useState(false);

  React.useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!isRoot || !sentinel || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsScrolled(!entry.isIntersecting);
      },
      { rootMargin: "-50px 0px 0px 0px", threshold: 0 }
    );

    observer.observe(sentinel);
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
        <button
          type="button"
          onClick={() => {
            if (pathname.startsWith("/ops/companies/")) {
              window.dispatchEvent(
                new CustomEvent("ops:company-detail-open-menu")
              );
            }
          }}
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
        <header className="sticky top-0 z-30 w-full shrink-0 bg-background pt-[env(safe-area-inset-top,0px)] select-none">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
            {/* Título a la izquierda: grande arriba y pequeño al contraerse con el scroll */}
            <p
              className={cn(
                "truncate tracking-tight text-foreground transition-all duration-200 origin-left",
                isScrolled
                  ? "text-[18px] font-semibold leading-6"
                  : "text-[28px] font-bold leading-8"
              )}
            >
              {title}
            </p>

            {/* Acción derecha siempre fija y alineada */}
            <div className="flex shrink-0 items-center -mr-1.5">
              {rightActionNode}
            </div>
          </div>
        </header>
        <div ref={sentinelRef} aria-hidden="true" className="h-px w-full shrink-0" />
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
