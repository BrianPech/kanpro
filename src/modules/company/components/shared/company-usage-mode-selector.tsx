"use client";

import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Briefcase01Icon,
  File02Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import {
  COMPANY_USAGE_MODE_OPTIONS,
  type CompanyUsageMode,
} from "@/modules/company/config/usage-mode";

export interface CompanyUsageModeSelectorProps {
  value: CompanyUsageMode;
  onChange: (nextMode: CompanyUsageMode) => void;
  disabled?: boolean;
  label?: string;
  helperText?: string;
  className?: string;
}

const MODE_ICONS = {
  operativa: Briefcase01Icon,
  laboral: File02Icon,
} as const;

export function CompanyUsageModeSelector({
  value,
  onChange,
  disabled = false,
  label = "¿De qué forma vas a usar la plataforma?",
  helperText = "Editable después en Configuración",
  className,
}: CompanyUsageModeSelectorProps) {
  return (
    <fieldset className={cn("flex flex-col gap-2 w-full", className)}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <legend className="text-[14px] font-semibold leading-[20px] text-foreground">
          {label}
        </legend>
        {helperText && (
          <span className="text-xs text-muted-foreground">{helperText}</span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full"
      >
        {COMPANY_USAGE_MODE_OPTIONS.map((option) => {
          const isSelected = value === option.value;
          const Icon = MODE_ICONS[option.value];

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn(
                "relative min-h-[72px] flex items-start gap-3 text-left rounded-[12px] p-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 disabled:cursor-not-allowed",
                isSelected
                  ? "border-2 border-primary bg-primary/5 text-foreground"
                  : "border border-border bg-card text-foreground hover:border-foreground/25 hover:bg-muted/30"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 size-9 rounded-[8px] flex items-center justify-center shrink-0 transition-colors",
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                <HugeiconsIcon icon={Icon} size={18} strokeWidth={1.75} />
              </span>

              <span className="flex flex-col gap-0.5 min-w-0 pr-5">
                <span className="text-[14px] font-semibold leading-[20px] text-foreground">
                  {option.title}
                </span>
                <span className="text-xs font-normal leading-[16px] text-muted-foreground">
                  {option.description}
                </span>
              </span>

              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-3 text-primary"
                >
                  <HugeiconsIcon
                    icon={Tick02Icon}
                    size={16}
                    strokeWidth={2.25}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
