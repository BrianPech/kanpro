"use client";

import React from "react";
import Link from "next/link";
import { useWatch } from "react-hook-form";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  Loading03Icon,
  Mail01Icon,
  SquareLock02Icon,
  Tick02Icon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useCompanyRegisterForm } from "../hooks/use-company-register-form";

export function CompanyRegisterForm() {
  const {
    credentialsRegister,
    credentialsControl,
    credentialsErrors,
    isSubmitting,
    submitError,
    showPassword,
    setShowPassword,
    handleRegisterSubmit,
  } = useCompanyRegisterForm();

  const passwordValue =
    useWatch({
      control: credentialsControl,
      name: "password",
    }) || "";

  const passwordChecks = [
    { id: "length", label: "8 caracteres", met: passwordValue.length >= 8 },
    { id: "upper", label: "Una mayúscula", met: /[A-Z]/.test(passwordValue) },
    { id: "number", label: "Un número", met: /\d/.test(passwordValue) },
  ];

  return (
    <div className="w-full max-w-[432px] flex flex-col gap-5">
      {/* Progreso del flujo */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>Paso 1 de 4</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={25}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Paso 1 de 4"
          className="h-1.5 w-full rounded-full bg-muted overflow-hidden"
        >
          <div className="h-full w-1/4 rounded-full bg-primary transition-all" />
        </div>
      </div>

      {/* Encabezado alineado a la izquierda */}
      <div className="flex flex-col items-start text-left">
        <h1 className="text-[26px] sm:text-[30px] font-semibold leading-tight tracking-[-0.6px] text-foreground">
          Cuenta de empresa
        </h1>
      </div>

      {/* Formulario */}
      <form
        onSubmit={handleRegisterSubmit}
        className="flex flex-col gap-5 w-full"
        noValidate
      >
        <div className="flex flex-col gap-4 w-full">
          {/* Correo electrónico */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="email"
              className="text-[14px] font-semibold leading-[20px] text-foreground"
            >
              Correo electrónico
            </Label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center"
              >
                <HugeiconsIcon icon={Mail01Icon} size={18} strokeWidth={1.75} />
              </span>
              <Input
                id="email"
                type="email"
                inputMode="email"
                enterKeyHint="next"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={isSubmitting}
                placeholder="nombre@empresa.mx"
                aria-invalid={Boolean(credentialsErrors.email)}
                aria-describedby="email-supporting"
                className="h-[52px] rounded-[10px] border-input bg-card pl-11 pr-3.5 text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                {...credentialsRegister("email")}
              />
            </div>
            {credentialsErrors.email?.message ? (
              <p
                id="email-supporting"
                role="alert"
                className="flex items-start gap-1.5 text-xs font-medium text-destructive"
              >
                <HugeiconsIcon
                  icon={AlertCircleIcon}
                  size={15}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="shrink-0 mt-0.5"
                />
                <span>{credentialsErrors.email.message}</span>
              </p>
            ) : (
              <p
                id="email-supporting"
                className="text-xs leading-4 text-muted-foreground"
              >
                Usa tu correo de dueño o corporativo
              </p>
            )}
          </div>

          {/* Contraseña */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="password"
              className="text-[14px] font-semibold leading-[20px] text-foreground"
            >
              Contraseña
            </Label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center"
              >
                <HugeiconsIcon
                  icon={SquareLock02Icon}
                  size={18}
                  strokeWidth={1.75}
                />
              </span>
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                enterKeyHint="done"
                autoComplete="new-password"
                disabled={isSubmitting}
                placeholder="Crea una contraseña"
                aria-invalid={Boolean(credentialsErrors.password)}
                aria-describedby="password-requirements"
                className="h-[52px] rounded-[10px] border-input bg-card pl-11 pr-[52px] text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                {...credentialsRegister("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute right-1 top-1/2 -translate-y-1/2 size-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-[8px]"
              >
                <HugeiconsIcon
                  icon={showPassword ? ViewOffSlashIcon : ViewIcon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
            </div>

            {credentialsErrors.password?.message && (
              <p
                role="alert"
                className="flex items-start gap-1.5 text-xs font-medium text-destructive"
              >
                <HugeiconsIcon
                  icon={AlertCircleIcon}
                  size={15}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="shrink-0 mt-0.5"
                />
                <span>{credentialsErrors.password.message}</span>
              </p>
            )}

            {/* Lista en vivo de requisitos de contraseña */}
            <ul
              id="password-requirements"
              aria-label="Requisitos de contraseña"
              className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs"
            >
              {passwordChecks.map((check) => (
                <li
                  key={check.id}
                  className={cn(
                    "inline-flex items-center gap-1 transition-colors",
                    check.met
                      ? "text-emerald-600 dark:text-emerald-400 font-medium"
                      : "text-muted-foreground"
                  )}
                >
                  <HugeiconsIcon
                    icon={Tick02Icon}
                    size={14}
                    strokeWidth={check.met ? 2.5 : 1.75}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <span>{check.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Error de envío junto al formulario */}
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            <HugeiconsIcon
              icon={AlertCircleIcon}
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
              className="shrink-0 mt-0.5"
            />
            <span>{submitError}</span>
          </div>
        )}

        {/* Botón principal */}
        <Button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full h-12 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary-hover text-[15px] font-semibold leading-[20px] cursor-pointer gap-2 transition-colors disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <HugeiconsIcon
                icon={Loading03Icon}
                size={18}
                strokeWidth={2}
                aria-hidden="true"
                className="animate-spin"
              />
              <span>Creando cuenta…</span>
            </>
          ) : (
            <span>Continuar</span>
          )}
        </Button>

        {/* Términos y privacidad debajo del botón (reemplaza el footer) */}
        <p className="text-center text-xs leading-5 text-muted-foreground">
          Al continuar aceptas los{" "}
          <Link
            href="/terms"
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
            Términos
          </Link>{" "}
          y el{" "}
          <Link
            href="/privacy"
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
            Aviso de privacidad
          </Link>
          .
        </p>
      </form>
    </div>
  );
}
