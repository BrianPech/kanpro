"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Building03Icon,
  Home01Icon,
  Shield01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";

const OPS_NAV_ITEMS = [
  {
    id: "home",
    labelKey: "home",
    href: "/ops",
    icon: Home01Icon,
    exact: true,
  },
  {
    id: "companies",
    labelKey: "companies",
    href: "/ops/companies",
    icon: Building03Icon,
    exact: false,
  },
  {
    id: "users",
    labelKey: "users",
    href: "/ops/users",
    icon: UserGroupIcon,
    exact: false,
  },
  {
    id: "moderation",
    labelKey: "moderation",
    href: "/ops/moderation",
    icon: Shield01Icon,
    exact: false,
  },
] as const;

export interface OpsBottomNavProps {
  pendingModerationCount?: number;
}

export function OpsBottomNav({
  pendingModerationCount = 0,
}: OpsBottomNavProps) {
  const pathname = usePathname();
  const t = useTranslations("ops.nav");

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pointer-events-none">
      <nav
        aria-label={t("ariaLabel")}
        className="pointer-events-auto h-[68px] w-full max-w-[420px] mx-auto px-2 rounded-full border border-border bg-card/95 backdrop-blur-md shadow-lg grid grid-cols-4 items-center select-none"
      >
        {OPS_NAV_ITEMS.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const showBadge =
            item.id === "moderation" && pendingModerationCount > 0;
          const badgeLabel =
            pendingModerationCount > 99 ? "99+" : String(pendingModerationCount);

          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
            >
              <span
                className={cn(
                  "relative w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                  isActive
                    ? "bg-primary/15 text-primary"
                    : "bg-transparent text-muted-foreground"
                )}
              >
                <HugeiconsIcon
                  icon={item.icon}
                  size={20}
                  strokeWidth={isActive ? 2 : 1.75}
                  aria-hidden="true"
                />
                {showBadge ? (
                  <span
                    aria-label={`${badgeLabel} pendientes`}
                    className="absolute -top-1 right-1 inline-flex min-w-4 h-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground"
                  >
                    {badgeLabel}
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                  isActive
                    ? "font-semibold text-primary"
                    : "font-medium text-muted-foreground"
                )}
              >
                {t(item.labelKey)}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
