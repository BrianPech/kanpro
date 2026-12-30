"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CircleAlert,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { optimizeImageForStorage } from "@/lib/storage/optimize-upload";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  updateCompanyAccountAction,
  uploadCompanyAccountAvatarAction,
} from "../actions/account";
import type { CompanyUserAccount } from "../services/company-account.service";

interface CompanyAccountFormProps {
  initialAccount: CompanyUserAccount;
}

const CONTROL_CLASS =
  "min-h-12 sm:min-h-10 h-auto w-full rounded-xl border-input bg-background px-4 sm:px-3 py-2.5 sm:py-2 text-base sm:text-sm font-normal shadow-none";

const LABEL_CLASS = "text-sm font-medium text-foreground";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (name.trim().slice(0, 2) || "KP").toUpperCase();
}

export function CompanyAccountForm({
  initialAccount,
}: CompanyAccountFormProps) {
  const router = useRouter();
  const [saved, setSaved] = React.useState<CompanyUserAccount>(initialAccount);
  const [fullName, setFullName] = React.useState(initialAccount.full_name);
  const [whatsappNumber, setWhatsappNumber] = React.useState(
    initialAccount.whatsapp_number
  );
  const [location, setLocation] = React.useState(initialAccount.location);
  const [avatarUrl, setAvatarUrl] = React.useState(initialAccount.avatar_url);
  const [isUploadingAvatar, setIsUploadingAvatar] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const hasUnsavedChanges =
    fullName.trim() !== saved.full_name.trim() ||
    whatsappNumber.trim() !== saved.whatsapp_number.trim() ||
    location.trim() !== saved.location.trim() ||
    avatarUrl.trim() !== saved.avatar_url.trim();

  const initials = getInitials(fullName || saved.email);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = "";
    if (!rawFile) return;

    if (rawFile.size > 5 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", {
        description: "La foto de perfil no debe superar los 5 MB.",
      });
      return;
    }

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(rawFile.type)
    ) {
      toast.error("Formato no compatible", {
        description: "Usa una imagen JPG, PNG o WEBP.",
      });
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const { file: optimizedFile, previewUrl } = await optimizeImageForStorage(
        rawFile,
        {
          maxWidth: 400,
          maxHeight: 400,
          quality: 0.82,
        }
      );

      if (optimizedFile.size > 1024 * 1024) {
        throw new Error("La imagen optimizada supera el límite de 1 MB.");
      }

      setAvatarUrl(previewUrl);

      const formData = new FormData();
      formData.append("file", optimizedFile);

      const uploadRes = await uploadCompanyAccountAvatarAction(formData);
      if (!uploadRes.success) {
        throw new Error(uploadRes.error);
      }

      setAvatarUrl(uploadRes.data.publicUrl);
      toast.success("Foto cargada", {
        description: "Guarda los cambios para actualizar tu perfil.",
      });
    } catch (err: unknown) {
      setAvatarUrl(saved.avatar_url);
      const message =
        err instanceof Error
          ? err.message
          : "No se pudo subir tu foto de perfil.";
      toast.error("Error al subir foto", { description: message });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleDiscard = () => {
    setFullName(saved.full_name);
    setWhatsappNumber(saved.whatsapp_number);
    setLocation(saved.location);
    setAvatarUrl(saved.avatar_url);
    toast.info("Cambios descartados", {
      description: "Se restauraron tus datos anteriores.",
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving || isUploadingAvatar) return;

    setIsSaving(true);
    try {
      const res = await updateCompanyAccountAction({
        full_name: fullName,
        whatsapp_number: whatsappNumber,
        location,
        avatar_url: avatarUrl,
      });

      if (!res.success) {
        toast.error("No se pudo guardar tu perfil", {
          description: res.error,
        });
        return;
      }

      setSaved(res.data);
      setFullName(res.data.full_name);
      setWhatsappNumber(res.data.whatsapp_number);
      setLocation(res.data.location);
      setAvatarUrl(res.data.avatar_url);

      window.dispatchEvent(
        new CustomEvent("kanpro:user-profile-updated", {
          detail: {
            name: res.data.full_name,
            avatar: res.data.avatar_url,
          },
        })
      );

      toast.success("Perfil actualizado", {
        description: "Tu foto y datos personales se guardaron correctamente.",
      });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto space-y-4 sm:space-y-6">
      {/* Encabezado limpio */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h1 className="text-2xl sm:text-[32px] font-semibold leading-tight sm:leading-[40px] tracking-tight text-foreground">
            Mi perfil
          </h1>
          {hasUnsavedChanges && (
            <Badge
              role="status"
              aria-live="polite"
              variant="outline"
              className="gap-1.5 border-warning-foreground/30 bg-warning text-warning-foreground text-xs font-medium"
            >
              <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
              <span>Sin guardar</span>
            </Badge>
          )}
        </div>

        {/* Acciones en escritorio (en móvil van en la zona inferior al alcance del pulgar) */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          {hasUnsavedChanges && (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={handleDiscard}
              className="min-h-10 rounded-xl text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Descartar</span>
            </Button>
          )}
          <Button
            type="submit"
            disabled={isSaving || isUploadingAvatar || !hasUnsavedChanges}
            className="min-h-10 rounded-xl cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                <span>Guardando...</span>
              </>
            ) : (
              <span>Guardar</span>
            )}
          </Button>
        </div>
      </div>

      {/* Sección 1: Identidad y foto de perfil */}
      <section
        aria-label="Foto de perfil"
        className="rounded-2xl border border-border bg-card p-4 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar className="size-14 sm:size-16 rounded-2xl border border-border shrink-0 after:hidden">
              {avatarUrl && (
                <AvatarImage
                  src={avatarUrl}
                  alt={fullName || "Foto de perfil"}
                  className="rounded-2xl object-cover"
                />
              )}
              <AvatarFallback className="rounded-2xl bg-muted text-foreground font-semibold text-base">
                {initials}
              </AvatarFallback>
            </Avatar>
            <p className="text-base font-semibold text-foreground truncate min-w-0">
              {fullName.trim() || "Tu nombre"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <label
              className={cn(
                "inline-flex items-center justify-center flex-1 sm:flex-none min-h-12 sm:min-h-10 px-4 rounded-xl border border-input bg-background text-sm font-medium text-foreground hover:bg-accent gap-2 cursor-pointer transition-colors focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                (isSaving || isUploadingAvatar) &&
                  "opacity-50 pointer-events-none"
              )}
            >
              {isUploadingAvatar ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    className="size-4 animate-spin shrink-0"
                  />
                  <span>Subiendo...</span>
                </>
              ) : (
                <>
                  <Upload aria-hidden="true" className="size-4 shrink-0" />
                  <span>{avatarUrl ? "Cambiar foto" : "Subir foto"}</span>
                </>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={isSaving || isUploadingAvatar}
                onChange={handleAvatarChange}
                className="sr-only"
                aria-label="Subir foto de perfil"
              />
            </label>

            {avatarUrl && (
              <Button
                type="button"
                variant="outline"
                disabled={isSaving || isUploadingAvatar}
                onClick={() => setAvatarUrl("")}
                className="min-h-12 sm:min-h-10 px-4 rounded-xl text-sm text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive cursor-pointer shrink-0"
              >
                <Trash2 aria-hidden="true" className="size-4 shrink-0" />
                <span>Quitar</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Sección 2: Datos personales */}
      <section
        aria-label="Datos personales"
        className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4"
      >
        <div className="space-y-2">
          <Label htmlFor="account_full_name" className={LABEL_CLASS}>
            Nombre completo
          </Label>
          <Input
            id="account_full_name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ej. Brian Sadiel"
            className={CONTROL_CLASS}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="account_email" className={LABEL_CLASS}>
              Correo electrónico
            </Label>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Lock aria-hidden="true" className="size-3.5 shrink-0" />
              <span>Solo lectura</span>
            </span>
          </div>
          <Input
            id="account_email"
            type="email"
            value={saved.email}
            readOnly
            aria-readonly="true"
            className={cn(
              CONTROL_CLASS,
              "bg-muted/60 text-foreground/85 cursor-default focus-visible:ring-1"
            )}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="account_phone" className={LABEL_CLASS}>
              Teléfono / WhatsApp
            </Label>
            <Input
              id="account_phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={30}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+52 999 000 0123"
              className={CONTROL_CLASS}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="account_location" className={LABEL_CLASS}>
              Ciudad / Ubicación
            </Label>
            <Input
              id="account_location"
              type="text"
              autoComplete="address-level2"
              maxLength={120}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ej. Mérida, Yucatán"
              className={CONTROL_CLASS}
            />
          </div>
        </div>
      </section>

      {/* Barra de acción principal en móvil: zona inferior al alcance del pulgar */}
      <div
        className={cn(
          "sm:hidden flex items-center gap-2 transition-all",
          hasUnsavedChanges &&
            "sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-20 rounded-2xl border border-border bg-card/95 backdrop-blur-md p-3 shadow-lg"
        )}
      >
        {hasUnsavedChanges && (
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={handleDiscard}
            className="min-h-12 flex-1 rounded-xl cursor-pointer"
          >
            <RotateCcw aria-hidden="true" className="size-4 shrink-0" />
            <span>Descartar</span>
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSaving || isUploadingAvatar || !hasUnsavedChanges}
          className="min-h-12 flex-1 rounded-xl cursor-pointer disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
        >
          {isSaving ? (
            <>
              <Loader2 aria-hidden="true" className="size-4 animate-spin shrink-0" />
              <span>Guardando...</span>
            </>
          ) : (
            <span>Guardar</span>
          )}
        </Button>
      </div>
    </form>
  );
}
