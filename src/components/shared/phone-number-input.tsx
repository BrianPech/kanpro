"use client";

import * as React from "react";
import {
  AsYouType,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const PHONE_COUNTRIES: {
  code: CountryCode;
  label: string;
  flag: string;
}[] = [
  { code: "MX", label: "México", flag: "🇲🇽" },
  { code: "US", label: "Estados Unidos", flag: "🇺🇸" },
  { code: "CA", label: "Canadá", flag: "🇨🇦" },
  { code: "GT", label: "Guatemala", flag: "🇬🇹" },
  { code: "BZ", label: "Belice", flag: "🇧🇿" },
  { code: "CO", label: "Colombia", flag: "🇨🇴" },
  { code: "AR", label: "Argentina", flag: "🇦🇷" },
  { code: "CL", label: "Chile", flag: "🇨🇱" },
  { code: "PE", label: "Perú", flag: "🇵🇪" },
  { code: "ES", label: "España", flag: "🇪🇸" },
];

function extractNationalPhoneInput(raw: string, country: CountryCode): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const parsed = parsePhoneNumberFromString(trimmed, country);
  if (parsed?.nationalNumber) {
    return new AsYouType(country).input(parsed.nationalNumber);
  }
  const callingCode = getCountryCallingCode(country);
  const withoutPrefix = trimmed.startsWith(`+${callingCode}`)
    ? trimmed.slice(callingCode.length + 1)
    : trimmed;
  const digits = withoutPrefix.replace(/\D/g, "");
  return digits ? new AsYouType(country).input(digits) : "";
}

function detectCountryFromValue(
  raw: string,
  fallback: CountryCode
): CountryCode {
  const parsed = parsePhoneNumberFromString(raw || "", fallback);
  const detected = parsed?.country;
  if (detected && PHONE_COUNTRIES.some((c) => c.code === detected)) {
    return detected;
  }
  return fallback;
}

export interface PhoneNumberInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  defaultCountry?: CountryCode;
  disabled?: boolean;
  invalid?: boolean;
  ariaDescribedBy?: string;
  className?: string;
}

export function PhoneNumberInput({
  id,
  value,
  onChange,
  defaultCountry = "MX",
  disabled = false,
  invalid = false,
  ariaDescribedBy,
  className,
}: PhoneNumberInputProps) {
  const [country, setCountry] = React.useState<CountryCode>(() =>
    detectCountryFromValue(value, defaultCountry)
  );

  const selectedCountry =
    PHONE_COUNTRIES.find((c) => c.code === country) ?? PHONE_COUNTRIES[0];

  return (
    <div
      className={cn(
        "flex h-12 sm:h-10 w-full items-stretch rounded-xl border border-input bg-card overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:border-ring transition-shadow",
        invalid &&
          "border-destructive focus-within:ring-destructive/30 focus-within:border-destructive",
        disabled && "opacity-60 pointer-events-none",
        className
      )}
    >
      <Select
        value={country}
        disabled={disabled}
        onValueChange={(val) => {
          if (!val) return;
          const nextCountry = val as CountryCode;
          setCountry(nextCountry);
          const currentDigits = extractNationalPhoneInput(
            value || "",
            country
          ).replace(/\D/g, "");
          if (currentDigits) {
            const nextCode = getCountryCallingCode(nextCountry);
            onChange(`+${nextCode}${currentDigits}`);
          }
        }}
      >
        <SelectTrigger
          aria-label="Código de país"
          className="h-full data-[size=default]:h-full w-auto shrink-0 rounded-none border-0 border-r border-input bg-muted/40 hover:bg-muted/60 px-3 gap-1.5 text-sm font-medium text-foreground shadow-none focus-visible:ring-0 cursor-pointer"
        >
          <span className="whitespace-nowrap">
            {selectedCountry.flag} +{getCountryCallingCode(country)}
          </span>
        </SelectTrigger>
        <SelectContent className="min-w-[220px]">
          {PHONE_COUNTRIES.map((c) => (
            <SelectItem key={c.code} value={c.code}>
              <span className="flex items-center gap-2">
                <span>{c.flag}</span>
                <span>{c.label}</span>
                <span className="text-muted-foreground">
                  +{getCountryCallingCode(c.code)}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        disabled={disabled}
        placeholder={country === "MX" ? "999 000 0123" : "Número de teléfono"}
        value={extractNationalPhoneInput(value || "", country)}
        onChange={(e) => {
          const raw = e.target.value;
          const trimmed = raw.trim();
          if (trimmed.startsWith("+")) {
            const parsed = parsePhoneNumberFromString(trimmed);
            if (
              parsed?.country &&
              PHONE_COUNTRIES.some((c) => c.code === parsed.country)
            ) {
              setCountry(parsed.country);
              onChange(parsed.number);
              return;
            }
          }
          const digits = raw.replace(/\D/g, "");
          const callingCode = getCountryCallingCode(country);
          onChange(digits ? `+${callingCode}${digits}` : "");
        }}
        aria-invalid={invalid}
        aria-describedby={ariaDescribedBy}
        className="h-full w-full min-w-0 bg-transparent px-3.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground outline-none"
      />
    </div>
  );
}
