"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Briefcase,
  ChevronRight,
  Clock,
  FileText,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Sun,
  Users,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChangePasswordForm } from "@/modules/account/components";
import type { CompanyUsageMode } from "@/modules/company/config/usage-mode";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

type MobileSettingsSubView =
  | "list"
  | "notifications"
  | "password"
  | "legal";

export interface MobileCompanySettingsProps {
  open?: boolean;
  onClose: () => void;
  usageMode: CompanyUsageMode;
  isSavingUsageMode: boolean;
  onUsageModeChange: (nextMode: CompanyUsageMode) => Promise<void>;
  toleranceMinutes: number;
  theme?: string;
  mounted: boolean;
  onThemeChange: (nextTheme: "light" | "dark" | "system") => void;
  notifications: {
    email: boolean;
    whatsapp: boolean;
    digest: boolean;
    contracts: boolean;
    leaves: boolean;
  };
  onToggleNotification: (
    key: string,
    currentVal: boolean,
    label: string
  ) => void;
}

const THEME_LABELS: Record<string, string> = {
  light: "Claro",
  dark: "Oscuro",
  system: "Sistema",
};

const USAGE_MODE_DETAILS: Record<
  CompanyUsageMode,
  {
    title: string;
    description: string;
    confirmSummary: string;
  }
> = {
  operativa: {
    title: "Operativa",
    description: "Empleados, asistencia, vacaciones y vacantes.",
    confirmSummary:
      "Se ocultarán Nómina, Contratos e Incidencias del menú. Tus datos no se borran y puedes volver a Laboral cuando quieras.",
  },
  laboral: {
    title: "Laboral",
    description: "Todo lo anterior + nómina, contratos e incidencias.",
    confirmSummary:
      "Aparecerán Nómina, Contratos e Incidencias laborales en tu menú y resumen de inicio.",
  },
};

export function MobileCompanySettings({
  open,
  onClose,
  usageMode,
  isSavingUsageMode,
  onUsageModeChange,
  toleranceMinutes,
  theme,
  mounted,
  onThemeChange,
  notifications,
  onToggleNotification,
}: MobileCompanySettingsProps) {
  const router = useRouter();
  const [subView, setSubView] = React.useState<MobileSettingsSubView>("list");
  const [pendingMode, setPendingMode] = React.useState<CompanyUsageMode | null>(
    null
  );
  const [isSignOutOthersOpen, setIsSignOutOthersOpen] = React.useState(false);
  const [isSigningOutOthers, setIsSigningOutOthers] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setSubView("list");
      setPendingMode(null);
    }
  }, [open]);

  const activeThemeValue = (mounted ? theme || "system" : "system") as
    | "light"
    | "dark"
    | "system";
  const activeThemeLabel = THEME_LABELS[activeThemeValue] || "Sistema";
  const ActiveThemeIcon =
    activeThemeValue === "dark"
      ? Moon
      : activeThemeValue === "light"
        ? Sun
        : Laptop;

  const subViewTitles: Record<MobileSettingsSubView, string> = {
    list: "Configuración",
    notifications: "Notificaciones",
    password: "Cambiar contraseña",
    legal: "Privacidad y términos",
  };

  const handleBack = () => {
    if (subView === "list") {
      onClose();
      return;
    }
    setSubView("list");
  };

  const handleConfirmUsageMode = async () => {
    if (!pendingMode) return;
    const target = pendingMode;
    setPendingMode(null);
    await onUsageModeChange(target);
  };

  const handleSignOutOthers = async () => {
    setIsSigningOutOthers(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) {
        toast.error("No se pudieron cerrar las demás sesiones", {
          description: error.message,
        });
        return;
      }
      toast.success("Sesiones cerradas en otros equipos");
      setIsSignOutOthersOpen(false);
    } catch {
      toast.error("Error inesperado al cerrar sesiones");
    } finally {
      setIsSigningOutOthers(false);
    }
  };

  return (
    <div className="md:hidden flex flex-col h-full w-full min-w-0 bg-background">
      {/* Topbar limpia */}
      <header className="shrink-0 flex min-h-14 items-center gap-1 px-4 pt-[env(safe-area-inset-top,0px)] bg-background">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleBack}
          aria-label={subView === "list" ? "Cerrar configuración" : "Regresar"}
          className="-ml-2 size-12 shrink-0 rounded-full text-foreground active:bg-muted cursor-pointer"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Button>
        <h2 className="text-lg font-semibold leading-6 text-foreground truncate">
          {subViewTitles[subView]}
        </h2>
      </header>

      {/* Cuerpo scrollable */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
        {subView === "list" && (
          <div className="space-y-5">
            {/* Empresa */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground px-1 block">
                Empresa
              </span>
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <div className="w-full min-h-[52px] px-4 py-2 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3 min-w-0">
                    <Briefcase
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground truncate">
                      Modo de uso
                    </span>
                  </span>
                  <Select
                    value={usageMode}
                    disabled={isSavingUsageMode}
                    onValueChange={(val) => {
                      if (
                        (val === "operativa" || val === "laboral") &&
                        val !== usageMode
                      ) {
                        setPendingMode(val);
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Seleccionar modo de uso"
                      className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer"
                    >
                      <SelectValue>
                        {usageMode === "operativa" ? "Operativa" : "Laboral"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem
                        value="operativa"
                        className="text-sm cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Users
                            aria-hidden="true"
                            className="size-4 text-muted-foreground shrink-0"
                          />
                          <span>Operativa</span>
                        </span>
                      </SelectItem>
                      <SelectItem
                        value="laboral"
                        className="text-sm cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Briefcase
                            aria-hidden="true"
                            className="size-4 text-muted-foreground shrink-0"
                          />
                          <span>Laboral</span>
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="h-px bg-border ml-12" />

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push("/dashboard/company/rules");
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Clock
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground truncate">
                      Reglas de la empresa
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground shrink-0"
                  />
                </button>
              </div>
            </div>

            {/* Preferencias */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground px-1 block">
                Preferencias
              </span>
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSubView("notifications")}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Bell
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground truncate">
                      Notificaciones
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground shrink-0"
                  />
                </button>

                <div className="h-px bg-border ml-12" />

                <div className="w-full min-h-[52px] px-4 py-2 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3 min-w-0">
                    <ActiveThemeIcon
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground truncate">
                      Tema
                    </span>
                  </span>
                  <Select
                    value={activeThemeValue}
                    onValueChange={(val) => {
                      if (val === "light" || val === "dark" || val === "system") {
                        onThemeChange(val);
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Seleccionar tema"
                      className="h-9 w-auto border-0 shadow-none bg-transparent px-1 gap-1.5 text-sm font-normal text-muted-foreground focus-visible:ring-0 cursor-pointer"
                    >
                      <SelectValue>{activeThemeLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="light" className="text-sm cursor-pointer">
                        <span className="inline-flex items-center gap-2">
                          <Sun
                            aria-hidden="true"
                            className="size-4 text-muted-foreground shrink-0"
                          />
                          <span>Claro</span>
                        </span>
                      </SelectItem>
                      <SelectItem value="dark" className="text-sm cursor-pointer">
                        <span className="inline-flex items-center gap-2">
                          <Moon
                            aria-hidden="true"
                            className="size-4 text-muted-foreground shrink-0"
                          />
                          <span>Oscuro</span>
                        </span>
                      </SelectItem>
                      <SelectItem value="system" className="text-sm cursor-pointer">
                        <span className="inline-flex items-center gap-2">
                          <Laptop
                            aria-hidden="true"
                            className="size-4 text-muted-foreground shrink-0"
                          />
                          <span>Sistema</span>
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Seguridad */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground px-1 block">
                Seguridad
              </span>
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSubView("password")}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Lock
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground truncate">
                      Cambiar contraseña
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground shrink-0"
                  />
                </button>

                <div className="h-px bg-border ml-12" />

                <button
                  type="button"
                  onClick={() => setIsSignOutOthersOpen(true)}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <LogOut
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground truncate">
                      Cerrar sesión en otros equipos
                    </span>
                  </span>
                </button>
              </div>
            </div>

            {/* Legal */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground px-1 block">
                Legal
              </span>
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSubView("legal")}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FileText
                      aria-hidden="true"
                      className="size-5 text-muted-foreground shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground truncate">
                      Privacidad y términos
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground shrink-0"
                  />
                </button>
              </div>
            </div>
          </div>
        )}

        {subView === "notifications" && (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
            {[
              {
                key: "kanpro_notify_email",
                label: "Postulaciones nuevas",
                description: "Avisos por correo cuando apliquen a tus vacantes",
                checked: notifications.email,
              },
              {
                key: "kanpro_notify_leaves",
                label: "Retardos y permisos",
                description: "Alertas de asistencia y solicitudes del equipo",
                checked: notifications.leaves,
              },
              {
                key: "kanpro_notify_contracts",
                label: "Contratos por vencer",
                description: "Recordatorios antes de la fecha de vencimiento",
                checked: notifications.contracts,
              },
              {
                key: "kanpro_notify_wa",
                label: "Avisos por WhatsApp",
                description: "Mensajes rápidos para acciones urgentes",
                checked: notifications.whatsapp,
              },
              {
                key: "kanpro_notify_digest",
                label: "Resumen diario",
                description: "Un correo con el movimiento del día",
                checked: notifications.digest,
              },
            ].map((item) => (
              <label
                key={item.key}
                className="min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium text-foreground block">
                    {item.label}
                  </span>
                  <span className="text-xs text-muted-foreground block">
                    {item.description}
                  </span>
                </div>
                <Switch
                  checked={item.checked}
                  onCheckedChange={() =>
                    onToggleNotification(item.key, item.checked, item.label)
                  }
                />
              </label>
            ))}
          </div>
        )}

        {subView === "password" && (
          <div className="rounded-2xl border border-border bg-card p-4">
            <ChangePasswordForm />
          </div>
        )}

        {subView === "legal" && (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
            <Link
              href="/privacidad"
              onClick={onClose}
              className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 active:bg-muted transition-colors"
            >
              <span className="text-sm font-medium text-foreground">
                Aviso de privacidad
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground shrink-0"
              />
            </Link>
            <Link
              href="/terminos"
              onClick={onClose}
              className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 active:bg-muted transition-colors"
            >
              <span className="text-sm font-medium text-foreground">
                Términos y condiciones
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground shrink-0"
              />
            </Link>
          </div>
        )}
      </div>

      {/* Confirmación de cambio de Modo de uso */}
      <AlertDialog
        open={pendingMode !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingMode(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Cambiar a modo{" "}
              {pendingMode ? USAGE_MODE_DETAILS[pendingMode].title : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingMode ? USAGE_MODE_DETAILS[pendingMode].confirmSummary : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-xl">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmUsageMode}
              disabled={isSavingUsageMode}
              className="min-h-11 rounded-xl"
            >
              {isSavingUsageMode ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Cambiar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmación de cerrar sesión en otros equipos */}
      <AlertDialog
        open={isSignOutOthersOpen}
        onOpenChange={setIsSignOutOthersOpen}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Cerrar sesión en otros equipos?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se cerrará tu sesión en todos los demás dispositivos. Tu sesión en
              este teléfono seguirá activa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-xl">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSignOutOthers}
              disabled={isSigningOutOthers}
              className="min-h-11 rounded-xl"
            >
              {isSigningOutOthers ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Cerrar sesiones"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
