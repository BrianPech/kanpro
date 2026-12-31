"use client";

import React, { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  Briefcase01Icon,
  LockPasswordIcon,
  Mail01Icon,
  Search01Icon,
  Tick02Icon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { AlertCircle, Loader2 } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { CandidateRegistrationIntent } from "../schemas/register.schema";
import { useCandidateRegisterForm } from "../hooks/use-candidate-register-form";

interface PasswordRequirementItem {
  id: string;
  label: string;
  met: boolean;
}

interface CandidateRegisterFormProps {
  initialIntent?: CandidateRegistrationIntent;
}

const INTENT_OPTIONS = [
  {
    value: "job_seeker" as const,
    title: "Buscar empleo",
    description: "Explora vacantes y postúlate en minutos",
    icon: Briefcase01Icon,
  },
  {
    value: "hire_services" as const,
    title: "Contratar servicios",
    description: "Encuentra profesionales independientes",
    icon: Search01Icon,
  },
] as const;

export function CandidateRegisterForm({
  initialIntent = "job_seeker",
}: CandidateRegisterFormProps) {
  const {
    register,
    handleSubmit,
    handleGoogleSignUp,
    errors,
    isSubmitting,
    isGoogleLoading,
    showPassword,
    setShowPassword,
    passwordValue,
    selectedIntent,
    setIntent,
  } = useCandidateRegisterForm(initialIntent);

  const isHireServices = selectedIntent === "hire_services";
  const isBusy = isSubmitting || isGoogleLoading;

  const passwordRequirements = useMemo<PasswordRequirementItem[]>(
    () => [
      {
        id: "min-length",
        label: "8+",
        met: passwordValue.length >= 8,
      },
      {
        id: "uppercase",
        label: "Mayúscula",
        met: /[A-Z]/.test(passwordValue),
      },
      {
        id: "number",
        label: "Número",
        met: /[0-9]/.test(passwordValue),
      },
    ],
    [passwordValue]
  );

  return (
    <div className="min-h-dvh w-full bg-background md:bg-muted/30 text-foreground flex flex-col font-sans selection:bg-primary/20">
      {/* Cabecera para tablet y escritorio */}
      <header className="hidden md:flex w-full items-center justify-between px-8 lg:px-12 py-5 shrink-0">
        <Link
          href="/"
          aria-label="K'anPro - Ir al inicio"
          className="inline-flex items-center gap-2.5 min-h-[48px] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring select-none"
        >
          <Image
            src="/images/kanpro-mark-light.svg"
            alt=""
            width={28}
            height={32}
            priority
            className="h-8 w-7 dark:hidden"
          />
          <Image
            src="/images/kanpro-mark-dark.svg"
            alt=""
            width={28}
            height={32}
            priority
            className="hidden h-8 w-7 dark:block"
          />
          <span className="text-xl font-bold leading-none tracking-tight text-foreground">
            K&apos;anPro
          </span>
        </Link>

        <Link
          href="/register"
          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-lg border border-control-border bg-background text-sm font-semibold text-foreground hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors shrink-0"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Volver</span>
        </Link>
      </header>

      {/* Contenedor único: 20px por lado en móvil, tarjeta centrada en md+ */}
      <main className="w-full flex-1 flex flex-col items-center md:justify-center md:px-6 md:py-6">
        <div className="w-full max-w-[464px] flex-1 md:flex-none flex flex-col px-5 pt-[env(safe-area-inset-top,0px)] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] md:rounded-2xl md:border md:border-border md:bg-card md:p-8 md:shadow-xs">
          {/* Topbar móvil compacta: ‹ + [K] K'anPro en una línea */}
          <div className="md:hidden relative flex items-center justify-center min-h-14 mb-4">
            <Link
              href="/register"
              aria-label="Volver a elegir perfil"
              className="absolute left-0 -ml-2 size-12 inline-flex items-center justify-center rounded-full text-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            >
              <HugeiconsIcon
                icon={ArrowLeft01Icon}
                size={20}
                strokeWidth={1.85}
                aria-hidden="true"
              />
            </Link>

            <Link
              href="/"
              aria-label="K'anPro - Ir al inicio"
              className="inline-flex items-center gap-2 select-none"
            >
              <Image
                src="/images/kanpro-mark-light.svg"
                alt=""
                width={22}
                height={24}
                priority
                className="h-6 w-[22px] dark:hidden"
              />
              <Image
                src="/images/kanpro-mark-dark.svg"
                alt=""
                width={22}
                height={24}
                priority
                className="hidden h-6 w-[22px] dark:block"
              />
              <span className="text-lg font-bold leading-none tracking-tight text-foreground">
                K&apos;anPro
              </span>
            </Link>
          </div>

          {/* Título sin subtítulo */}
          <h1 className="text-[26px] md:text-[28px] font-bold leading-tight tracking-tight text-foreground">
            Crea tu cuenta
          </h1>

          {/* Formulario con aire bien repartido */}
          <form
            onSubmit={handleSubmit}
            className="mt-6 flex-1 flex flex-col gap-5 w-full"
            noValidate
          >
            {/* Opciones apiladas con descripción (en pantallas bajas, 2 columnas) */}
            <fieldset className="flex flex-col gap-2 w-full">
              <legend className="text-sm font-medium leading-5 text-foreground mb-1">
                ¿Qué quieres hacer?
              </legend>
              <div
                role="radiogroup"
                aria-label="¿Qué quieres hacer en K'anPro?"
                className="grid grid-cols-1 [@media(max-height:700px)]:grid-cols-2 gap-2.5 w-full"
              >
                {INTENT_OPTIONS.map((option) => {
                  const isSelected = selectedIntent === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isBusy}
                      onClick={() => setIntent(option.value)}
                      className={cn(
                        "relative flex items-center gap-3 min-h-[64px] w-full rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                        isSelected
                          ? "border-primary bg-primary/5 text-foreground"
                          : "border-input bg-background text-foreground active:bg-muted/50"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-9 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        <HugeiconsIcon
                          icon={option.icon}
                          size={18}
                          strokeWidth={1.85}
                        />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5 pr-6">
                        <span className="text-sm font-semibold leading-5 text-foreground">
                          {option.title}
                        </span>
                        <span className="text-xs leading-4 text-muted-foreground [@media(max-height:700px)]:hidden">
                          {option.description}
                        </span>
                      </span>
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-primary"
                        >
                          <HugeiconsIcon
                            icon={Tick02Icon}
                            size={18}
                            strokeWidth={2.4}
                          />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Nombre y apellido (solo al contratar servicios) */}
            {isHireServices && (
              <div className="grid grid-cols-2 gap-2.5 w-full">
                <div className="flex flex-col gap-1.5 w-full">
                  <Label
                    htmlFor="firstName"
                    className="text-sm font-medium leading-5 text-foreground"
                  >
                    Nombre
                  </Label>
                  <Input
                    id="firstName"
                    type="text"
                    autoComplete="given-name"
                    placeholder="Tu nombre"
                    disabled={isBusy}
                    aria-invalid={Boolean(errors.firstName)}
                    aria-describedby={
                      errors.firstName ? "firstName-error" : undefined
                    }
                    className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base font-normal text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
                    {...register("firstName")}
                  />
                  {errors.firstName?.message && (
                    <p
                      id="firstName-error"
                      role="alert"
                      className="flex items-center gap-1 text-xs font-medium text-destructive"
                    >
                      <AlertCircle
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{errors.firstName.message}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 w-full">
                  <Label
                    htmlFor="lastName"
                    className="text-sm font-medium leading-5 text-foreground"
                  >
                    Apellido
                  </Label>
                  <Input
                    id="lastName"
                    type="text"
                    autoComplete="family-name"
                    placeholder="Tu apellido"
                    disabled={isBusy}
                    aria-invalid={Boolean(errors.lastName)}
                    aria-describedby={
                      errors.lastName ? "lastName-error" : undefined
                    }
                    className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base font-normal text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
                    {...register("lastName")}
                  />
                  {errors.lastName?.message && (
                    <p
                      id="lastName-error"
                      role="alert"
                      className="flex items-center gap-1 text-xs font-medium text-destructive"
                    >
                      <AlertCircle
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{errors.lastName.message}</span>
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Correo */}
            <div className="flex flex-col gap-1.5 w-full">
              <Label
                htmlFor="email"
                className="text-sm font-medium leading-5 text-foreground"
              >
                Correo
              </Label>
              <div className="relative w-full">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center justify-center"
                >
                  <HugeiconsIcon
                    icon={Mail01Icon}
                    size={18}
                    strokeWidth={1.75}
                  />
                </span>
                <Input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="tu@correo.com"
                  disabled={isBusy}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className="h-12 w-full rounded-xl border border-input bg-background pl-11 pr-3.5 text-base font-normal text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
                  {...register("email")}
                />
              </div>
              {errors.email?.message && (
                <p
                  id="email-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-destructive"
                >
                  <AlertCircle
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errors.email.message}</span>
                </p>
              )}
            </div>

            {/* Contraseña */}
            <div className="flex flex-col gap-1.5 w-full">
              <Label
                htmlFor="password"
                className="text-sm font-medium leading-5 text-foreground"
              >
                Contraseña
              </Label>
              <div className="relative w-full">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center justify-center"
                >
                  <HugeiconsIcon
                    icon={LockPasswordIcon}
                    size={18}
                    strokeWidth={1.75}
                  />
                </span>
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Crea una contraseña"
                  disabled={isBusy}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password
                      ? "password-error password-requirements"
                      : "password-requirements"
                  }
                  className="h-12 w-full rounded-xl border border-input bg-background pl-11 pr-12 text-base font-normal text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  aria-pressed={showPassword}
                  className="absolute right-0 top-1/2 -translate-y-1/2 size-12 inline-flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                >
                  <HugeiconsIcon
                    icon={showPassword ? ViewOffSlashIcon : ViewIcon}
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
              </div>
              {errors.password?.message && (
                <p
                  id="password-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-destructive"
                >
                  <AlertCircle
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errors.password.message}</span>
                </p>
              )}

              {/* Requisitos en una sola fila */}
              <ul
                id="password-requirements"
                aria-label="Requisitos de contraseña"
                className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1"
              >
                {passwordRequirements.map((req) => (
                  <li
                    key={req.id}
                    className="inline-flex items-center gap-1.5 text-xs leading-4"
                  >
                    {req.met ? (
                      <HugeiconsIcon
                        icon={Tick02Icon}
                        size={13}
                        strokeWidth={2.5}
                        aria-hidden="true"
                        className="shrink-0 text-emerald-600 dark:text-emerald-400"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="size-2.5 rounded-full border border-muted-foreground/60 shrink-0"
                      />
                    )}
                    <span
                      className={cn(
                        "transition-colors",
                        req.met
                          ? "font-semibold text-emerald-600 dark:text-emerald-400"
                          : "font-normal text-muted-foreground"
                      )}
                    >
                      <span className="sr-only">
                        {req.met ? "Cumplido: " : "Pendiente: "}
                      </span>
                      {req.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Acciones: Continuar + separador o + Google + Términos */}
            <div className="flex flex-col gap-3.5 pt-1">
              <Button
                type="submit"
                disabled={isBusy}
                className="h-12 w-full rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground flex items-center justify-center gap-2 text-[15px] font-semibold cursor-pointer transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin text-primary-foreground"
                      aria-hidden="true"
                    />
                    <span>Creando cuenta…</span>
                  </>
                ) : (
                  <span>Continuar</span>
                )}
              </Button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-medium text-muted-foreground">
                  o
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={handleGoogleSignUp}
                className="h-12 w-full rounded-xl border-input bg-card hover:bg-muted/50 text-foreground flex items-center justify-center gap-2.5 text-[15px] font-medium cursor-pointer transition-colors"
              >
                {isGoogleLoading ? (
                  <Loader2
                    className="size-4 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-5 shrink-0"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.955 1.19 15.245 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                )}
                <span>
                  {isGoogleLoading
                    ? "Conectando con Google…"
                    : "Continuar con Google"}
                </span>
              </Button>

              <p className="text-center text-xs leading-4 text-muted-foreground pt-0.5">
                Al continuar aceptas los{" "}
                <Link
                  href="/terms"
                  className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
                >
                  Términos
                </Link>{" "}
                y el{" "}
                <Link
                  href="/privacy"
                  className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
                >
                  Aviso de privacidad
                </Link>
                .
              </p>
            </div>

            {/* Anclado al fondo en pantallas altas; desplazable con teclado abierto */}
            <div className="mt-auto pt-6 flex items-center justify-center gap-1.5 min-h-12 w-full">
              <span className="text-sm text-muted-foreground">
                ¿Ya tienes cuenta?
              </span>
              <Link
                href="/login"
                className="inline-flex items-center justify-center min-h-12 px-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md transition-colors"
              >
                Entra
              </Link>
            </div>
          </form>
        </div>
      </main>

      {/* Pie de página para tablet y escritorio */}
      <footer className="hidden md:flex w-full min-h-[60px] items-center justify-between gap-4 px-8 lg:px-12 py-4 text-xs shrink-0">
        <p className="text-muted-foreground">© 2026 K&apos;anPro. México.</p>
        <nav
          aria-label="Enlaces legales y soporte"
          className="flex items-center gap-6 font-medium text-link"
        >
          <Link
            href="/privacy"
            className="inline-flex items-center min-h-10 hover:underline underline-offset-4 transition-colors"
          >
            Aviso de privacidad
          </Link>
          <Link
            href="/terms"
            className="inline-flex items-center min-h-10 hover:underline underline-offset-4 transition-colors"
          >
            Términos
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center min-h-10 hover:underline underline-offset-4 transition-colors"
          >
            Soporte
          </Link>
        </nav>
      </footer>
    </div>
  );
}
