"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { optimizeImageForStorage } from "@/lib/storage/optimize-upload";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { updateCompanyAccountAction } from "../actions/account";
import type { CompanyUserAccount } from "../services/company-account.service";

interface CompanyAccountFormProps {
  initialAccount: CompanyUserAccount;
}

const CONTROL_CLASS =
  "h-12 sm:h-9 w-full rounded-lg border-input bg-background px-3.5 sm:px-3 text-base sm:text-sm font-normal shadow-none";

const LABEL_CLASS = "text-xs font-medium text-foreground";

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

      const supabase = createClient();
      const fileExt =
        optimizedFile.name.split(".").pop()?.toLowerCase() || "webp";
      // Usamos nombre único con upsert: false porque storage.objects en `avatars`
      // solo exige política INSERT (evita fallar si aún no se aplica SELECT RLS).
      const filePath = `${initialAccount.id}/avatar-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, optimizedFile, {
          upsert: false,
          contentType: optimizedFile.type,
          cacheControl: "31536000",
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      if (urlData?.publicUrl) {
        setAvatarUrl(urlData.publicUrl);
        toast.success("Foto cargada", {
          description: "Guarda los cambios para actualizar tu perfil.",
        });
      }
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
    <form onSubmit={handleSubmit} className="space-y-6 w-full">
      {/* Header limpio con acción única */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[32px] font-semibold leading-[40px] tracking-tight text-foreground">
              Mi perfil
            </h1>
            {hasUnsavedChanges && (
              <Badge
                variant="outline"
                className="border-warning-foreground/30 bg-warning text-warning-foreground text-xs font-medium"
              >
                Sin guardar
              </Badge>
            )}
          </div>
          <p className="text-[14px] font-normal leading-[20px] text-muted-foreground">
            Administra tu foto de perfil y tus datos personales de cuenta.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          {hasUnsavedChanges && (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={handleDiscard}
              className="h-12 sm:h-9 flex-1 sm:flex-none rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Descartar</span>
            </Button>
          )}
          <Button
            type="submit"
            disabled={isSaving || isUploadingAvatar || !hasUnsavedChanges}
            className="h-12 sm:h-9 flex-1 sm:flex-none rounded-lg cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                <span>Guardando...</span>
              </>
            ) : (
              <span>Guardar cambios</span>
            )}
          </Button>
        </div>
      </div>

      {/* Formulario plano en 1 sola columna centrada (max-w-2xl) */}
      <div className="w-full max-w-2xl mx-auto divide-y divide-border/60 border-t border-border/60">
        {/* Sección 1: Foto de perfil */}
        <section className="py-6 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Foto de perfil
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <Avatar className="size-16 rounded-xl border border-border shrink-0 after:hidden">
                {avatarUrl && (
                  <AvatarImage
                    src={avatarUrl}
                    alt={fullName || "Foto de perfil"}
                    className="rounded-xl object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-muted text-foreground font-semibold text-base">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {fullName.trim() || "Tu nombre"}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {saved.email}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  JPG, PNG o WEBP · máximo 5 MB
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                className={cn(
                  "inline-flex items-center justify-center h-12 sm:h-8 px-4 sm:px-3 rounded-lg border border-input bg-background text-sm sm:text-xs font-medium text-foreground hover:bg-accent gap-1.5 cursor-pointer transition-colors",
                  (isSaving || isUploadingAvatar) &&
                    "opacity-50 pointer-events-none"
                )}
              >
                {isUploadingAvatar ? (
                  <>
                    <Loader2
                      aria-hidden="true"
                      className="size-3.5 animate-spin"
                    />
                    <span>Subiendo...</span>
                  </>
                ) : (
                  <>
                    <Upload aria-hidden="true" className="size-3.5" />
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
                  variant="ghost"
                  size="sm"
                  disabled={isSaving || isUploadingAvatar}
                  onClick={() => setAvatarUrl("")}
                  className="h-12 sm:h-8 px-3 sm:px-2.5 rounded-lg text-sm sm:text-xs text-muted-foreground hover:text-destructive cursor-pointer"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                  <span>Quitar</span>
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Sección 2: Datos personales */}
        <section className="py-6 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Datos personales
          </h2>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="account_full_name" className={LABEL_CLASS}>
                Nombre completo
              </Label>
              <Input
                id="account_full_name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Brian Sadiel"
                className={CONTROL_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="account_email" className={LABEL_CLASS}>
                Correo electrónico
              </Label>
              <Input
                id="account_email"
                type="email"
                value={saved.email}
                disabled
                readOnly
                className={cn(CONTROL_CLASS, "bg-muted/50 text-muted-foreground")}
              />
              <p className="text-xs text-muted-foreground">
                Tu correo de acceso se gestiona desde Seguridad y Acceso en Configuración.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="account_phone" className={LABEL_CLASS}>
                  Teléfono / WhatsApp
                </Label>
                <Input
                  id="account_phone"
                  type="tel"
                  maxLength={30}
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+52 999 000 0123"
                  className={CONTROL_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="account_location" className={LABEL_CLASS}>
                  Ciudad / Ubicación
                </Label>
                <Input
                  id="account_location"
                  type="text"
                  maxLength={120}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ej. Mérida, Yucatán"
                  className={CONTROL_CLASS}
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </form>
  );
}
