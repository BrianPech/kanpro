"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, ChevronLeft, Eye, EyeOff, Loader2 } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCompanyRegisterForm } from "../hooks/use-company-register-form";

export function CompanyRegisterForm() {
  const {
    credentialsRegister,
    credentialsErrors,
    isSubmitting,
    showPassword,
    setShowPassword,
    handleRegisterSubmit,
  } = useCompanyRegisterForm();

  return (
    <div className="w-full max-w-[432px] flex flex-col gap-6">
      {/* Encabezado del registro */}
      <div className="flex flex-col items-center text-center gap-2">
        <h1 className="text-[28px] sm:text-[32px] font-semibold leading-[36px] sm:leading-[40px] tracking-[-0.8px] text-foreground">
          Crea tu cuenta de empresa
        </h1>
        <p className="text-[16px] font-normal leading-[24px] text-muted-foreground">
          Ingresa tu correo y crea una contraseña.
        </p>
      </div>

      {/* Formulario */}
      <form
        onSubmit={handleRegisterSubmit}
        className="flex flex-col gap-6 w-full"
        noValidate
      >
        <div className="flex flex-col gap-5 w-full">
          {/* Correo electrónico */}
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="email"
              className="text-[14px] font-semibold leading-[20px] text-foreground"
            >
              Correo electrónico
            </Label>
            <Input
              id="email"
              type="email"
              inputMode="email"
              enterKeyHint="next"
              placeholder="nombre@empresa.mx"
              autoComplete="email"
              aria-invalid={Boolean(credentialsErrors.email)}
              aria-describedby="email-supporting"
              className="h-14 rounded-[8px] border-input bg-card px-4 text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
              {...credentialsRegister("email")}
            />
            {credentialsErrors.email?.message ? (
              <p
                id="email-supporting"
                role="alert"
                className="flex items-start gap-1.5 text-[13px] font-medium leading-[18px] text-destructive"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{credentialsErrors.email.message}</span>
              </p>
            ) : (
              <p
                id="email-supporting"
                className="text-[14px] font-normal leading-[20px] text-muted-foreground"
              >
                Usa el correo del dueño de la empresa o un correo corporativo.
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
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                enterKeyHint="done"
                placeholder="Crea una contraseña"
                autoComplete="new-password"
                aria-invalid={Boolean(credentialsErrors.password)}
                aria-describedby="password-supporting"
                className="h-14 rounded-[8px] border-input bg-card pl-4 pr-14 text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                {...credentialsRegister("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute right-1 top-1/2 -translate-y-1/2 size-12 flex items-center justify-center text-foreground/80 hover:text-foreground transition-colors cursor-pointer rounded-[8px]"
              >
                {showPassword ? (
                  <EyeOff className="size-5" aria-hidden="true" />
                ) : (
                  <Eye className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>
            {credentialsErrors.password?.message ? (
              <p
                id="password-supporting"
                role="alert"
                className="flex items-start gap-1.5 text-[13px] font-medium leading-[18px] text-destructive"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{credentialsErrors.password.message}</span>
              </p>
            ) : (
              <p
                id="password-supporting"
                className="text-[14px] font-normal leading-[20px] text-muted-foreground"
              >
                Mínimo 8 caracteres, una mayúscula y un número.
              </p>
            )}
          </div>
        </div>

        {/* Botón principal */}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-12 rounded-[8px] bg-primary text-primary-foreground hover:bg-primary-hover text-[15px] font-semibold leading-[20px] cursor-pointer gap-2 transition-colors"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Creando cuenta...</span>
            </>
          ) : (
            <span>Continuar</span>
          )}
        </Button>

        {/* Volver a elegir perfil */}
        <Link
          href="/register"
          className="min-h-12 w-full inline-flex items-center justify-center gap-2 text-[14px] font-semibold leading-[20px] text-link hover:underline underline-offset-4 transition-colors rounded-[8px]"
        >
          <ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
          <span>Volver a elegir perfil</span>
        </Link>
      </form>
    </div>
  );
}
