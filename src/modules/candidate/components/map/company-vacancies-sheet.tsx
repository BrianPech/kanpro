"use client";

import * as React from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Briefcase01Icon,
  CheckmarkCircle02Icon,
  Location01Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { NearbyCompanyPinWithDistance } from "../../services/nearby-companies";

export interface CompanyVacanciesSheetProps {
  company: NearbyCompanyPinWithDistance | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(false);

  React.useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

export function CompanyVacanciesSheet({
  company,
  open,
  onOpenChange,
}: CompanyVacanciesSheetProps) {
  const isDesktop = useIsDesktop();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isDesktop ? "right" : "bottom"}
        className={
          isDesktop
            ? "w-full sm:max-w-md p-0 flex flex-col"
            : "max-h-[82dvh] rounded-t-[20px] p-0 flex flex-col"
        }
      >
        {company && (
          <>
            <SheetHeader className="p-6 pb-4 border-b border-border text-left shrink-0 pr-14">
              <div className="flex items-start gap-3">
                <Avatar className="size-12 rounded-[12px] border border-border shrink-0">
                  {company.logoUrl && (
                    <AvatarImage
                      src={company.logoUrl}
                      alt={`Logo de ${company.companyName}`}
                    />
                  )}
                  <AvatarFallback className="rounded-[12px] bg-muted text-foreground font-semibold text-sm">
                    {getInitials(company.companyName)}
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <SheetTitle className="text-[18px] font-bold leading-[24px] text-foreground">
                      {company.companyName}
                    </SheetTitle>
                    {company.isVerified && (
                      <Badge
                        variant="secondary"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold"
                      >
                        <HugeiconsIcon
                          icon={CheckmarkCircle02Icon}
                          size={14}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Verificada</span>
                      </Badge>
                    )}
                  </div>

                  <SheetDescription className="text-[13px] leading-[18px] text-muted-foreground">
                    {company.industry ? `${company.industry} · ` : ""}
                    {company.distanceKm < 0.2
                      ? "A menos de 200 m de ti"
                      : `A ${company.distanceKm.toFixed(1)} km de ti`}
                  </SheetDescription>
                </div>
              </div>

              <div className="mt-3 flex items-start gap-2 text-[13px] leading-[18px] text-muted-foreground">
                <HugeiconsIcon
                  icon={Location01Icon}
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="shrink-0 mt-0.5"
                />
                <span className="min-w-0">
                  {company.address}
                  {company.isApproximateCoords ? " (ubicación aproximada por zona)" : ""}
                </span>
              </div>
            </SheetHeader>

            <div className="px-6 py-3 bg-muted/40 border-b border-border flex items-center justify-between shrink-0">
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-foreground">
                <HugeiconsIcon
                  icon={Briefcase01Icon}
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {company.vacancies.length === 1
                  ? "1 vacante disponible"
                  : `${company.vacancies.length} vacantes disponibles`}
              </span>
            </div>

            <ScrollArea className="flex-1 min-h-0">
              <ul
                aria-label={`Vacantes disponibles en ${company.companyName}`}
                className="p-4 sm:p-6 flex flex-col gap-3"
              >
                {company.vacancies.map((vacancy) => (
                  <li key={vacancy.id}>
                    <Link
                      href={`/dashboard/candidate/vacancies/${vacancy.id}`}
                      onClick={() => onOpenChange(false)}
                      className="group flex items-center justify-between gap-3 min-h-[72px] p-4 rounded-[12px] border border-border bg-card hover:border-primary/60 hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[15px] font-semibold leading-[21px] text-foreground group-hover:text-primary transition-colors">
                          {vacancy.title}
                        </p>
                        <p className="text-[13px] font-medium leading-[18px] text-foreground">
                          {vacancy.formattedSalary}
                        </p>
                        <p className="text-[12px] leading-[17px] text-muted-foreground">
                          {vacancy.employmentType} · {vacancy.modality}
                          {vacancy.zone ? ` · ${vacancy.zone}` : ""}
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className="size-[48px] shrink-0 rounded-[10px] bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                      >
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          size={20}
                          strokeWidth={2}
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
