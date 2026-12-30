"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Loading03Icon,
  Mail01Icon,
  PencilEdit02Icon,
  RefreshIcon,
  SquareLock02Icon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { createClient } from "@/lib/supabase/client";
import { loginEmailSchema } from "../schemas/login.schema";
import { translateSupabaseAuthError } from "../services/auth-service";
import { useLoginForm } from "../hooks/use-login-form";

export function LoginForm() {
  const {
    register,
    handleSubmit,
    errors,
    isSubmitting,
    isGoogleSubmitting,
    submitError,
    showPassword,
    setShowPassword,
    onSubmit,
    handleGoogleSignIn,
  } = useLoginForm();
  const isBusy = isSubmitting || isGoogleSubmitting;

  // Contextual recovery drawer state (Figma 365:5403 & 365:5457)
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<"request" | "sent">(
    "request"
  );
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [isSendingRecovery, setIsSendingRecovery] = useState(false);

  const sendRecoveryLink = async (emailValue: string) => {
    const parsed = loginEmailSchema.safeParse(emailValue);
    if (!parsed.success) {
      setRecoveryError(
        parsed.error.issues[0]?.message || "Ingresa un correo electrónico válido."
      );
      return;
    }
    const cleanEmail = parsed.data;

    setIsSendingRecovery(true);
    setRecoveryError(null);
    try {
      const supabase = createClient();
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${origin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        throw new Error(
          translateSupabaseAuthError(
            error,
            "No se pudo enviar el enlace de recuperación."
          )
        );
      }
      setRecoveryEmail(cleanEmail);
      setRecoveryStep("sent");
    } catch (err) {
      setRecoveryError(
        translateSupabaseAuthError(
          err,
          "No se pudo enviar el enlace de recuperación."
        )
      );
    } finally {
      setIsSendingRecovery(false);
    }
  };

  const handleRecoverySubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (isSendingRecovery) return;
    await sendRecoveryLink(recoveryEmail);
  };

  const handleResendRecovery = async () => {
    if (isSendingRecovery) return;
    await sendRecoveryLink(recoveryEmail);
    toast.success("Enlace reenviado");
  };

  return (
    <div className="w-full max-w-[432px] flex flex-col gap-5">
      {/* Logo centrado pegado al formulario */}
      <div className="flex justify-center">
        <Link
          href="/"
          aria-label="K'anPro - Ir al inicio"
          className="inline-flex items-end gap-1.5 select-none rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <Image
            src="/images/kanpro-mark-light.svg"
            alt=""
            width={34}
            height={38}
            priority
            className="h-9 w-8 shrink-0 dark:hidden"
          />
          <Image
            src="/images/kanpro-mark-dark.svg"
            alt=""
            width={34}
            height={38}
            priority
            className="hidden h-9 w-8 shrink-0 dark:block"
          />
          <span className="text-[24px] font-semibold leading-none tracking-tight whitespace-nowrap pb-0.5">
            <span className="text-foreground">an </span>
            <span className="text-link">Pro</span>
          </span>
        </Link>
      </div>

      {/* Título y subtítulo alineados a la izquierda */}
      <div className="flex flex-col items-start text-left gap-1">
        <h1 className="text-[28px] sm:text-[32px] font-semibold leading-tight tracking-[-0.6px] text-foreground">
          Inicia sesión
        </h1>
        <p className="text-sm leading-5 text-muted-foreground">
          Entra para gestionar tu empresa o buscar empleo.
        </p>
      </div>

      {/* Formulario */}
      <form
        method="post"
        action="#"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit(onSubmit)(e);
        }}
        className="flex flex-col gap-4 w-full"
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
                placeholder="nombre@ejemplo.com"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={isBusy}
                aria-invalid={Boolean(errors.email)}
                className="h-[52px] rounded-[10px] border-input bg-card pl-11 pr-3.5 text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                {...register("email")}
              />
            </div>
            {errors.email?.message && (
              <p role="alert" className="text-xs font-semibold text-destructive">
                {errors.email.message}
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
                placeholder="Ingresa tu contraseña"
                autoComplete="current-password"
                disabled={isBusy}
                aria-invalid={Boolean(errors.password)}
                className="h-[52px] rounded-[10px] border-input bg-card pl-11 pr-[52px] text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute right-1 top-1/2 -translate-y-1/2 size-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-[6px]"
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
              <p role="alert" className="text-xs font-semibold text-destructive">
                {errors.password.message}
              </p>
            )}

            {/* Recuperación debajo del campo, a la derecha */}
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setRecoveryError(null);
                  setRecoveryStep("request");
                  setRecoveryOpen(true);
                }}
                className="inline-flex min-h-10 cursor-pointer items-center text-[13.5px] font-medium leading-5 text-link hover:underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[6px] px-1"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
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
          disabled={isBusy}
          aria-busy={isSubmitting}
          className="w-full h-[48px] rounded-[10px] bg-primary text-primary-foreground hover:bg-primary-hover text-[15px] font-semibold leading-[20px] cursor-pointer gap-2 transition-colors disabled:opacity-70"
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
              <span>Iniciando…</span>
            </>
          ) : (
            <span>Iniciar sesión</span>
          )}
        </Button>

        {/* Separador "o" + Continuar con Google */}
        <div className="flex items-center gap-3 text-xs text-muted-foreground select-none">
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
          <span>o</span>
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          aria-busy={isGoogleSubmitting}
          onClick={handleGoogleSignIn}
          className="w-full h-[48px] rounded-[10px] border-input bg-card hover:bg-muted/60 text-[14px] font-semibold text-foreground cursor-pointer gap-2.5 transition-colors"
        >
          {isGoogleSubmitting ? (
            <>
              <HugeiconsIcon
                icon={Loading03Icon}
                size={18}
                strokeWidth={2}
                aria-hidden="true"
                className="animate-spin"
              />
              <span>Conectando…</span>
            </>
          ) : (
            <>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-4 shrink-0"
              >
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              <span>Continuar con Google</span>
            </>
          )}
        </Button>

        {/* Enlace al registro */}
        <div className="min-h-[48px] flex items-center justify-center gap-2 text-[14px] leading-[20px]">
          <span className="text-muted-foreground font-normal">
            ¿Todavía no tienes cuenta?
          </span>
          <Link
            href="/register"
            className="inline-flex min-h-[48px] items-center font-semibold text-link hover:underline underline-offset-4 transition-colors"
          >
            Crea una cuenta
          </Link>
        </div>
      </form>

      {/* Sheet contextual: Recupera tu contraseña / Revisa tu correo (Figma 365:5403 & 365:5457) */}
      <Sheet
        open={recoveryOpen}
        onOpenChange={(open) => {
          if (!open && !isSendingRecovery) {
            setRecoveryOpen(false);
          }
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto flex w-full max-w-[460px] max-h-[calc(100dvh-64px)] flex-col gap-4 rounded-t-[24px] border-t border-border bg-background px-6 pt-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] shadow-xl"
        >
          <div className="flex h-[48px] items-center justify-between gap-2">
            <SheetTitle className="text-[20px] font-semibold leading-[28px] text-foreground">
              {recoveryStep === "request"
                ? "Recupera tu contraseña"
                : "Revisa tu correo"}
            </SheetTitle>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label="Cerrar"
                  className="-mr-2 inline-flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              }
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={24}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </SheetClose>
          </div>

          {recoveryStep === "request" ? (
            <form
              onSubmit={handleRecoverySubmit}
              className="flex flex-col gap-5"
            >
              <p className="text-[16px] leading-[22px] text-muted-foreground">
                Escribe el correo de tu cuenta para solicitar un enlace de
                recuperación.
              </p>

              <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                Correo electrónico
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="h-[56px] w-full rounded-[8px] border border-input bg-background px-4 text-[16px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </label>

              <p className="text-[14px] leading-[19px] text-muted-foreground">
                Podrás crear una contraseña nueva desde el enlace del correo.
              </p>

              {recoveryError && (
                <p role="alert" className="text-[14px] text-destructive">
                  {recoveryError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSendingRecovery}
                aria-busy={isSendingRecovery}
                className="mt-2 inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={isSendingRecovery ? Loading03Icon : Mail01Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={isSendingRecovery ? "animate-spin" : undefined}
                />
                <span>
                  {isSendingRecovery ? "Enviando…" : "Enviar enlace"}
                </span>
              </button>
            </form>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-[16px] leading-[22px] text-foreground">
                Si hay una cuenta con este correo, recibirás un enlace para
                cambiar tu contraseña.
              </p>
              <p className="break-all text-[16px] font-medium leading-[22px] text-foreground">
                {recoveryEmail}
              </p>
              <p className="text-[14px] leading-[19px] text-muted-foreground">
                Revisa spam si no encuentras el mensaje.
              </p>

              {recoveryError && (
                <p role="alert" className="text-[14px] text-destructive">
                  {recoveryError}
                </p>
              )}

              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={handleResendRecovery}
                  disabled={isSendingRecovery}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-4 rounded-[8px] text-[14px] font-normal text-foreground transition-colors hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <HugeiconsIcon
                    icon={isSendingRecovery ? Loading03Icon : RefreshIcon}
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className={isSendingRecovery ? "animate-spin" : undefined}
                  />
                  <span>Reenviar enlace</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryError(null);
                    setRecoveryStep("request");
                  }}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-4 rounded-[8px] text-[14px] font-normal text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <HugeiconsIcon
                    icon={PencilEdit02Icon}
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Corregir correo</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                className="mt-2 inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Listo</span>
              </button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
