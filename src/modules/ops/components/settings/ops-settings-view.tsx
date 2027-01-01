"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  Alert02Icon,
  ArrowRight01Icon,
  Building03Icon,
  Cancel01Icon,
  ComputerIcon,
  File01Icon,
  Flag01Icon,
  Globe02Icon,
  InformationCircleIcon,
  LockPasswordIcon,
  Moon02Icon,
  Shield01Icon,
  ShieldKeyIcon,
  SmartPhone01Icon,
  Sun02Icon,
  Tag01Icon,
  Tick02Icon,
  UserAdd01Icon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { setOpsLocaleAction } from "@/modules/ops/actions/set-ops-locale";
import type { OpsLocale } from "@/i18n/config";
import type { OpsPlatformSummary } from "@/modules/ops/services/ops-platform-settings.service";

type ThemeOption = "system" | "light" | "dark";
type NotificationKey =
  | "newReports"
  | "pendingCompanies"
  | "criticalErrors"
  | "usageAlerts";

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemeOption;
  icon: IconSvgElement;
}> = [
  { value: "system", icon: ComputerIcon },
  { value: "light", icon: Sun02Icon },
  { value: "dark", icon: Moon02Icon },
];

const LANGUAGE_OPTIONS: ReadonlyArray<{ value: OpsLocale }> = [
  { value: "es" },
  { value: "en" },
];

interface RowVisualProps {
  icon: IconSvgElement;
  label: string;
  description?: string;
  trailing?: React.ReactNode;
}

function SettingsRowVisual({
  icon,
  label,
  description,
  trailing,
}: RowVisualProps) {
  return (
    <>
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
        <HugeiconsIcon
          icon={icon}
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-medium text-foreground">
          {label}
        </span>
        {description ? (
          <span className="block text-xs text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
      {trailing}
    </>
  );
}

function ChevronTrailing({ value }: { value?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
      {value ? <span className="text-xs font-medium">{value}</span> : null}
      <HugeiconsIcon
        icon={ArrowRight01Icon}
        size={18}
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </span>
  );
}

interface OptionPickerSheetProps<T extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  closeLabel: string;
  selected: T;
  options: ReadonlyArray<{
    value: T;
    label: string;
    icon?: IconSvgElement;
  }>;
  onSelect: (value: T) => void;
  disabled?: boolean;
}

function OptionPickerSheet<T extends string>({
  open,
  onOpenChange,
  title,
  description,
  closeLabel,
  selected,
  options,
  onSelect,
  disabled = false,
}: OptionPickerSheetProps<T>) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[80dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
      >
        <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
          <SheetTitle className="text-base font-semibold text-foreground">
            {title}
          </SheetTitle>
          <SheetDescription className="sr-only">{description}</SheetDescription>
          <SheetClose
            render={
              <button
                type="button"
                aria-label={closeLabel}
                className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              />
            }
          >
            <HugeiconsIcon
              icon={Cancel01Icon}
              size={20}
              strokeWidth={2}
              aria-hidden="true"
            />
          </SheetClose>
        </SheetHeader>

        <div className="p-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-1">
          {options.map((option) => {
            const isSelected = option.value === selected;

            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => onSelect(option.value)}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
              >
                {option.icon ? (
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                    <HugeiconsIcon
                      icon={option.icon}
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>
                ) : null}
                <span className="flex-1 text-sm font-medium text-foreground">
                  {option.label}
                </span>
                {isSelected ? (
                  <HugeiconsIcon
                    icon={Tick02Icon}
                    size={20}
                    strokeWidth={2.25}
                    className="shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}

const emptySubscribe = () => () => {};

export interface OpsSettingsViewProps {
  platformSummary: OpsPlatformSummary;
}

export function OpsSettingsView({ platformSummary }: OpsSettingsViewProps) {
  const t = useTranslations("ops.settings");
  const tAccount = useTranslations("ops.account");
  const locale = useLocale() as OpsLocale;
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [themeSheetOpen, setThemeSheetOpen] = React.useState(false);
  const [languageSheetOpen, setLanguageSheetOpen] = React.useState(false);
  const [isPendingLocale, startLocaleTransition] = React.useTransition();

  // shortcut: estado local de notificaciones hasta conectar tabla de preferencias de admin
  const [notifications, setNotifications] = React.useState<
    Record<NotificationKey, boolean>
  >({
    newReports: true,
    pendingCompanies: true,
    criticalErrors: true,
    usageAlerts: false,
  });

  const activeTheme: ThemeOption =
    isClient && (theme === "light" || theme === "dark" || theme === "system")
      ? theme
      : "system";

  const handleSelectTheme = (nextTheme: ThemeOption) => {
    setTheme(nextTheme);
    setThemeSheetOpen(false);
  };

  const handleSelectLanguage = (nextLocale: OpsLocale) => {
    setLanguageSheetOpen(false);
    if (nextLocale === locale) return;
    startLocaleTransition(async () => {
      const result = await setOpsLocaleAction(nextLocale);
      if (result.success) {
        router.refresh();
      }
    });
  };

  const toggleNotification = (key: NotificationKey, checked: boolean) => {
    setNotifications((prev) => ({ ...prev, [key]: checked }));
  };

  const rowButtonClass =
    "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer";

  const securityItems: ReadonlyArray<{
    id: string;
    label: string;
    icon: IconSvgElement;
    href?: string;
  }> = [
    {
      id: "password",
      label: t("security.password"),
      icon: LockPasswordIcon,
      href: "/ops/settings/password",
    },
    {
      id: "two-factor",
      label: t("security.twoFactor"),
      icon: ShieldKeyIcon,
      href: "/ops/settings/two-factor",
    },
    {
      id: "sessions",
      label: t("security.sessions"),
      icon: SmartPhone01Icon,
      href: "/ops/settings/sessions",
    },
  ];

  const notificationItems: ReadonlyArray<{
    key: NotificationKey;
    label: string;
    icon: IconSvgElement;
  }> = [
    { key: "newReports", label: t("notifications.newReports"), icon: Flag01Icon },
    {
      key: "pendingCompanies",
      label: t("notifications.pendingCompanies"),
      icon: Building03Icon,
    },
    {
      key: "criticalErrors",
      label: t("notifications.criticalErrors"),
      icon: Alert02Icon,
    },
    {
      key: "usageAlerts",
      label: t("notifications.usageAlerts"),
      icon: Activity01Icon,
    },
  ];

  const platformItems: ReadonlyArray<{
    id: string;
    label: string;
    icon: IconSvgElement;
    value?: string;
    href?: string;
  }> = [
    {
      id: "maintenance",
      label: t("platform.maintenance"),
      icon: Wrench01Icon,
      value: platformSummary.maintenanceEnabled
        ? t("platform.statusActive")
        : t("platform.statusInactive"),
      href: "/ops/settings/maintenance",
    },
    {
      id: "company-registration",
      label: t("platform.companyRegistration"),
      icon: UserAdd01Icon,
      value: platformSummary.companyRegistrationOpen
        ? t("platform.statusOpen")
        : t("platform.statusClosed"),
      href: "/ops/settings/company-registration",
    },
    {
      id: "vacancy-categories",
      label: t("platform.vacancyCategories"),
      icon: Tag01Icon,
      href: "/ops/settings/categories",
    },
  ];

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4 space-y-6">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Seguridad */}
      <section aria-labelledby="ops-settings-security" className="space-y-2">
        <h2
          id="ops-settings-security"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("groups.security")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {securityItems.map((item) =>
            item.href ? (
              <Link key={item.id} href={item.href} className={rowButtonClass}>
                <SettingsRowVisual
                  icon={item.icon}
                  label={item.label}
                  trailing={<ChevronTrailing />}
                />
              </Link>
            ) : (
              // shortcut: sin subpantallas de seguridad todavía; conectar conforme se implementen
              <button key={item.id} type="button" className={rowButtonClass}>
                <SettingsRowVisual
                  icon={item.icon}
                  label={item.label}
                  trailing={<ChevronTrailing />}
                />
              </button>
            )
          )}
        </div>
      </section>

      {/* Preferencias */}
      <section aria-labelledby="ops-settings-preferences" className="space-y-2">
        <h2
          id="ops-settings-preferences"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("groups.preferences")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <button
            type="button"
            onClick={() => setThemeSheetOpen(true)}
            className={rowButtonClass}
          >
            <SettingsRowVisual
              icon={Sun02Icon}
              label={t("preferences.theme")}
              trailing={
                <ChevronTrailing
                  value={t(`preferences.themeOptions.${activeTheme}`)}
                />
              }
            />
          </button>

          <button
            type="button"
            onClick={() => setLanguageSheetOpen(true)}
            className={rowButtonClass}
          >
            <SettingsRowVisual
              icon={Globe02Icon}
              label={t("preferences.language")}
              trailing={
                <ChevronTrailing
                  value={t(`preferences.languageOptions.${locale}`)}
                />
              }
            />
          </button>
        </div>
      </section>

      {/* Notificaciones */}
      <section
        aria-labelledby="ops-settings-notifications"
        className="space-y-2"
      >
        <h2
          id="ops-settings-notifications"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("groups.notifications")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {notificationItems.map((item) => (
            <label
              key={item.key}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50 cursor-pointer select-none"
            >
              <SettingsRowVisual
                icon={item.icon}
                label={item.label}
                trailing={
                  <Switch
                    checked={notifications[item.key]}
                    onCheckedChange={(checked) =>
                      toggleNotification(item.key, checked)
                    }
                    aria-label={item.label}
                  />
                }
              />
            </label>
          ))}
        </div>
      </section>

      {/* Plataforma */}
      <section aria-labelledby="ops-settings-platform" className="space-y-2">
        <h2
          id="ops-settings-platform"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("groups.platform")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {platformItems.map((item) =>
            item.href ? (
              <Link key={item.id} href={item.href} className={rowButtonClass}>
                <SettingsRowVisual
                  icon={item.icon}
                  label={item.label}
                  trailing={<ChevronTrailing value={item.value} />}
                />
              </Link>
            ) : (
              // shortcut: sin subpantallas de plataforma todavía; conectar conforme se implementen
              <button key={item.id} type="button" className={rowButtonClass}>
                <SettingsRowVisual
                  icon={item.icon}
                  label={item.label}
                  trailing={<ChevronTrailing value={item.value} />}
                />
              </button>
            )
          )}
        </div>
      </section>

      {/* Acerca de */}
      <section aria-labelledby="ops-settings-about" className="space-y-2">
        <h2
          id="ops-settings-about"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("groups.about")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <Link href="/terms" className={rowButtonClass}>
            <SettingsRowVisual
              icon={File01Icon}
              label={t("about.terms")}
              trailing={<ChevronTrailing />}
            />
          </Link>
          <Link href="/privacy" className={rowButtonClass}>
            <SettingsRowVisual
              icon={Shield01Icon}
              label={t("about.privacy")}
              trailing={<ChevronTrailing />}
            />
          </Link>
          <div className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5">
            <SettingsRowVisual
              icon={InformationCircleIcon}
              label={t("about.version")}
              trailing={
                <span className="shrink-0 text-xs font-medium text-muted-foreground">
                  v0.1.0
                </span>
              }
            />
          </div>
        </div>
      </section>

      <OptionPickerSheet
        open={themeSheetOpen}
        onOpenChange={setThemeSheetOpen}
        title={t("preferences.themeSheetTitle")}
        description={t("preferences.themeSheetDescription")}
        closeLabel={tAccount("close")}
        selected={activeTheme}
        options={THEME_OPTIONS.map((option) => ({
          value: option.value,
          label: t(`preferences.themeOptions.${option.value}`),
          icon: option.icon,
        }))}
        onSelect={handleSelectTheme}
      />

      <OptionPickerSheet
        open={languageSheetOpen}
        onOpenChange={setLanguageSheetOpen}
        title={t("preferences.languageSheetTitle")}
        description={t("preferences.languageSheetDescription")}
        closeLabel={tAccount("close")}
        selected={locale}
        disabled={isPendingLocale}
        options={LANGUAGE_OPTIONS.map((option) => ({
          value: option.value,
          label: t(`preferences.languageOptions.${option.value}`),
        }))}
        onSelect={handleSelectLanguage}
      />
    </main>
  );
}
