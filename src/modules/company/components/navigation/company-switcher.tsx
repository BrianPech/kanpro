"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Check,
  ChevronsUpDown,
  Plus,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { switchCompanyAction } from "@/modules/company/actions/tenant-actions";
import type { UserCompanyItem } from "@/modules/company/services/company-tenant.service";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";
import { CreateCompanyModal } from "./create-company-modal";

interface CompanySwitcherProps {
  companies: UserCompanyItem[];
  activeCompanyId?: string;
  className?: string;
  collapsed?: boolean;
  variant?: "default" | "sidebar";
}

const roleLabels: Record<string, string> = {
  owner: "Dueño",
  admin: "Admin",
  recruiter: "Reclutador",
  viewer: "Lector",
};

export function CompanySwitcher({
  companies,
  activeCompanyId,
  className,
  collapsed = false,
  variant = "default",
}: CompanySwitcherProps) {
  const router = useRouter();
  const { isMobile } = useSidebar();
  const [isPending, startTransition] = React.useTransition();
  const [targetSwitchingId, setTargetSwitchingId] = React.useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);

  const activeCompany =
    companies.find((c) => c.companyId === activeCompanyId) || companies[0] || null;

  const handleSwitchCompany = (companyId: string) => {
    if (companyId === activeCompany?.companyId || isPending) return;

    setTargetSwitchingId(companyId);
    startTransition(async () => {
      try {
        const result = await switchCompanyAction({ companyId });
        if (result.success) {
          toast.success("Empresa cambiada", {
            description: `Ahora estás operando como ${
              companies.find((c) => c.companyId === companyId)?.companyName || "la empresa seleccionada"
            }.`,
          });
          router.refresh();
        } else {
          toast.error("Error al cambiar de empresa", {
            description: result.error,
          });
        }
      } catch (err) {
        console.error("Error switching company:", err);
        toast.error("Error inesperado al cambiar de empresa");
      } finally {
        setTargetSwitchingId(null);
      }
    });
  };

  const handleCreateNew = () => {
    setIsCreateModalOpen(true);
  };

  if (!activeCompany && companies.length === 0) {
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCreateNew}
          className={cn("gap-2 font-medium border-dashed text-primary hover:border-primary", className)}
        >
          <Plus className="size-4" />
          <span>Registrar Empresa</span>
        </Button>
        <CreateCompanyModal
          open={isCreateModalOpen}
          onOpenChange={setIsCreateModalOpen}
        />
      </>
    );
  }

  const isSidebar = variant === "sidebar";
  const words = (activeCompany?.companyName || "K").trim().split(/\s+/);
  const initials =
    words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : (activeCompany?.companyName || "K").substring(0, 2).toUpperCase();

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Seleccionar Empresa"
            className={cn(
              isSidebar
                ? "flex items-center gap-2.5 w-full px-2 py-1.5 rounded-lg bg-transparent hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[popup-open]:bg-sidebar-accent data-[popup-open]:text-sidebar-accent-foreground transition-colors text-left font-normal select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                : "flex items-center gap-2.5 h-10 px-2.5 rounded-xl border border-border/80 bg-background/50 hover:bg-muted/70 transition-all text-left font-normal select-none shadow-2xs cursor-pointer",
              !isSidebar &&
                (collapsed
                  ? "w-10 p-0 justify-center"
                  : "max-w-[240px] md:max-w-[280px]"),
              className
            )}
          />
        }
      >
        <Avatar
          className={cn(
            "shrink-0 after:hidden",
            isSidebar
              ? "size-8 rounded-lg"
              : "size-6 rounded-md border border-border/60"
          )}
        >
          {activeCompany?.logoUrl ? (
            <AvatarImage
              src={activeCompany.logoUrl}
              alt=""
              className={isSidebar ? "rounded-lg object-cover" : "rounded-md"}
            />
          ) : null}
          <AvatarFallback
            className={cn(
              "font-semibold",
              isSidebar
                ? "rounded-lg text-xs bg-sidebar-primary text-sidebar-primary-foreground"
                : "rounded-md text-[10px] bg-primary/10 text-primary font-bold"
            )}
          >
            {initials}
          </AvatarFallback>
        </Avatar>

        {!collapsed && (
          <div className="grid flex-1 text-left leading-tight min-w-0">
            <span
              className={cn(
                "truncate",
                isSidebar
                  ? "text-sm font-medium text-sidebar-foreground"
                  : "text-xs font-semibold text-foreground"
              )}
            >
              {activeCompany?.companyName || "Seleccionar Empresa"}
            </span>
            <span
              className={cn(
                "flex items-center gap-1 truncate",
                isSidebar
                  ? "text-xs text-muted-foreground"
                  : "text-[10px] text-muted-foreground"
              )}
            >
              {isSidebar
                ? "Empresa activa"
                : roleLabels[activeCompany?.role || "owner"] || "Organización"}
              {activeCompany?.verificationStatus === "verified" && (
                <ShieldCheck className="size-3 text-emerald-500 shrink-0" />
              )}
            </span>
          </div>
        )}

        {!collapsed && (
          <div className="ml-auto shrink-0 text-sidebar-foreground/80">
            {isPending ? (
              <Loader2 className="size-4 animate-spin text-primary" />
            ) : (
              <ChevronsUpDown
                aria-hidden="true"
                className={isSidebar ? "size-4" : "size-3.5 text-muted-foreground/70"}
              />
            )}
          </div>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={isSidebar ? (isMobile ? "bottom" : "right") : "bottom"}
        align="start"
        sideOffset={4}
        className="w-(--anchor-width) min-w-56 rounded-lg p-1"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-1.5 text-xs text-muted-foreground">
            Mis empresas
          </DropdownMenuLabel>

          <div className="max-h-56 overflow-y-auto">
            {companies.map((comp) => {
              const isSelected = comp.companyId === activeCompany?.companyId;
              const isSwitchingThis = targetSwitchingId === comp.companyId;
              const compWords = comp.companyName.trim().split(/\s+/);
              const compInitials =
                compWords.length >= 2
                  ? (compWords[0][0] + compWords[1][0]).toUpperCase()
                  : comp.companyName.substring(0, 2).toUpperCase();

              return (
                <DropdownMenuItem
                  key={comp.companyId}
                  disabled={isPending}
                  onClick={() => handleSwitchCompany(comp.companyId)}
                  className={cn(
                    "gap-2 p-2 rounded-md cursor-pointer",
                    isSelected && "bg-accent"
                  )}
                >
                  <Avatar className="size-6 rounded-md border border-border shrink-0 after:hidden">
                    {comp.logoUrl ? (
                      <AvatarImage
                        src={comp.logoUrl}
                        alt=""
                        className="rounded-md object-cover"
                      />
                    ) : null}
                    <AvatarFallback className="rounded-md bg-transparent text-[10px] font-semibold text-foreground">
                      {compInitials}
                    </AvatarFallback>
                  </Avatar>

                  <span className="flex-1 truncate text-sm">
                    {comp.companyName}
                  </span>

                  {isSwitchingThis ? (
                    <Loader2 className="ml-auto size-3.5 animate-spin text-muted-foreground shrink-0" />
                  ) : isSelected ? (
                    <Check
                      aria-hidden="true"
                      className="ml-auto size-3.5 text-foreground shrink-0"
                    />
                  ) : null}
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={handleCreateNew}
          className="gap-2 p-2 rounded-md cursor-pointer"
        >
          <div className="flex size-6 items-center justify-center rounded-md border border-border bg-transparent shrink-0">
            <Plus aria-hidden="true" className="size-4" />
          </div>
          <span className="font-medium text-muted-foreground truncate">
            Registrar otra empresa
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    <CreateCompanyModal
      open={isCreateModalOpen}
      onOpenChange={setIsCreateModalOpen}
    />
    </>
  );
}
