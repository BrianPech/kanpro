"use client";

import React, { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Loading03Icon,
  Mail01Icon,
  PencilEdit02Icon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { createClient } from "@/lib/supabase/client";
import { translateSupabaseAuthError } from "../services/auth-service";
import { useLoginForm } from "../hooks/use-login-form";

export function LoginForm() {
  const {
    register,
    handleSubmit,
    errors,
    isSubmitting,
    showPassword,
    setShowPassword,
    onSubmit,
  } = useLoginForm();
  const [rememberMe, setRememberMe] = useState(false);

  // Contextual recovery drawer state (Figma 365:5403 & 365:5457)
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<"request" | "sent">(
    "request"
  );
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [isSendingRecovery, setIsSendingRecovery] = useState(false);

  const sendRecoveryLink = async (emailValue: string) => {
    const trimmed = emailValue.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setRecoveryError("Ingresa un correo electrónico válido.");
      return;
    }

    setIsSendingRecovery(true);
    setRecoveryError(null);
    try {
      const supabase = createClient();
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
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
      setRecoveryEmail(trimmed);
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
    <div className="w-full max-w-[432px] flex flex-col gap-6">
      {/* Encabezado de acceso */}
      <div className="flex flex-col items-center text-center">
        <h1 className="text-[28px] sm:text-[32px] font-semibold leading-[40px] tracking-[-0.8px] text-foreground">
          Inicia sesión en Kanpro
        </h1>
      </div>

      {/* Formulario */}
      <form
        method="post"
        action="#"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit(onSubmit)(e);
        }}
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
              placeholder="nombre@ejemplo.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              className="h-[52px] rounded-[8px] border-input bg-card px-[14px] text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
              {...register("email")}
            />
            {errors.email?.message && (
              <p className="text-xs font-semibold text-destructive">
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
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Ingresa tu contraseña"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                className="h-[52px] rounded-[8px] border-input bg-card pl-[14px] pr-[52px] text-[16px] leading-[24px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute right-1 top-1/2 -translate-y-1/2 size-[44px] flex items-center justify-center text-foreground/80 hover:text-foreground transition-colors cursor-pointer rounded-[6px]"
              >
                {showPassword ? (
                  <EyeOff className="size-5" />
                ) : (
                  <Eye className="size-5" />
                )}
              </button>
            </div>
            {errors.password?.message && (
              <p className="text-xs font-semibold text-destructive">
                {errors.password.message}
              </p>
            )}

            {/* Preferencia de sesión y recuperación */}
            <div className="min-h-[48px] flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <label
                htmlFor="remember-me"
                className="inline-flex min-h-[48px] items-center gap-2 cursor-pointer select-none"
              >
                <Checkbox
                  id="remember-me"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(Boolean(checked))}
                  className="size-[18px] rounded-[4px] border-input bg-card dark:bg-card"
                />
                <span className="text-[14px] font-medium leading-[20px] text-foreground">
                  Mantener mi sesión iniciada
                </span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setRecoveryError(null);
                  setRecoveryStep("request");
                  setRecoveryOpen(true);
                }}
                className="inline-flex min-h-[48px] cursor-pointer items-center text-[14px] font-medium leading-[20px] text-link hover:underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[6px] px-1"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          </div>
        </div>

        {/* Botón principal */}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-[48px] rounded-[8px] bg-primary text-primary-foreground hover:bg-primary-hover text-[14px] font-semibold leading-[19px] cursor-pointer gap-2 transition-colors"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Iniciando sesión...</span>
            </>
          ) : (
            <span>Iniciar sesión</span>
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
                  autoComplete="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="h-[56px] w-full rounded-[8px] border border-input bg-background px-4 text-[14px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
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
