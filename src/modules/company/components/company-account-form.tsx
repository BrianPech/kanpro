"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  Camera,
  ChevronRight,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { optimizeImageForStorage } from "@/lib/storage/optimize-upload";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { CompanySettingsModal } from "./company-settings-dialog";
import {
  updateCompanyAccountAction,
  uploadCompanyAccountAvatarAction,
} from "../actions/account";
import type { CompanyUserAccount } from "../services/company-account.service";

interface CompanyAccountFormProps {
  initialAccount: CompanyUserAccount;
  roleLabel?: string;
  companyName?: string;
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
  roleLabel = "Cuenta de empresa",
  companyName,
}: CompanyAccountFormProps) {
  const router = useRouter();
  const [saved, setSaved] = React.useState<CompanyUserAccount>(initialAccount);
  const [fullName, setFullName] = React.useState(initialAccount.full_name);
  const [whatsappNumber, setWhatsappNumber] = React.useState(
    initialAccount.whatsapp_number
  );
  const [location, setLocation] = React.useState(initialAccount.location);
  const [avatarUrl, setAvatarUrl] = React.useState(initialAccount.avatar_url);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [settingsSection, setSettingsSection] = React.useState<"account" | "notifications">("account");
  const nameInputRef = React.useRef<HTMLInputElement>(null);
  const phoneInputRef = React.useRef<HTMLInputElement>(null);

  const hasUnsavedChanges =
    fullName.trim() !== saved.full_name.trim() ||
    whatsappNumber.trim() !== saved.whatsapp_number.trim() ||
    location.trim() !== saved.location.trim() ||
    avatarUrl.trim() !== saved.avatar_url.trim();

  const initials = getInitials(fullName || saved.email);

  const handleStartEditing = () => {
    setIsEditing(true);
    requestAnimationFrame(() => nameInputRef.current?.focus());
  };

  const handleEditPhone = () => {
    setIsEditing(true);
    requestAnimationFrame(() => phoneInputRef.current?.focus());
  };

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
      setIsEditing(true);
      toast.success("Foto cargada", {
        description: "Presiona Guardar para actualizar tu perfil.",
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

  const handleCancelEdit = () => {
    setFullName(saved.full_name);
    setWhatsappNumber(saved.whatsapp_number);
    setLocation(saved.location);
    setAvatarUrl(saved.avatar_url);
    setIsEditing(false);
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
      setIsEditing(false);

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

  const handleLogout = () => {
    window.location.href = "/auth/logout";
  };

  const openSettings = (section: "account" | "notifications") => {
    setSettingsSection(section);
    setIsSettingsOpen(true);
  };

  return (
    <>
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-lg mx-auto flex flex-col gap-5 pt-2"
    >
      {/* Cabecera en una sola columna: Avatar centrado -> Nombre (o input) -> Email -> Rol -> Acción principal */}
      <section
        aria-label="Resumen de perfil"
        className="flex flex-col items-center text-center gap-4"
      >
        <div className="relative inline-flex items-center justify-center">
          <Avatar className="size-24 rounded-full border border-border shrink-0 after:hidden">
            {avatarUrl && (
              <AvatarImage
                src={avatarUrl}
                alt={fullName || "Foto de perfil"}
                className="rounded-full object-cover"
              />
            )}
            <AvatarFallback className="rounded-full bg-muted text-foreground font-semibold text-2xl">
              {initials}
            </AvatarFallback>
          </Avatar>

          <label
            className={cn(
              "group absolute -bottom-1.5 -right-1.5 inline-flex size-12 items-center justify-center rounded-full cursor-pointer",
              (isSaving || isUploadingAvatar) && "opacity-50 pointer-events-none"
            )}
          >
            <span className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors group-hover:bg-accent group-focus-within:ring-2 group-focus-within:ring-ring group-focus-within:ring-offset-2">
              {isUploadingAvatar ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Camera aria-hidden="true" className="size-4" />
              )}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={isSaving || isUploadingAvatar}
              onChange={handleAvatarChange}
              className="sr-only"
              aria-label={avatarUrl ? "Cambiar foto de perfil" : "Subir foto de perfil"}
            />
          </label>
        </div>

        <div className="flex flex-col items-center gap-1.5 min-w-0 w-full">
          {isEditing ? (
            <div className="w-full max-w-xs">
              <Label htmlFor="account_full_name" className="sr-only">
                Nombre completo
              </Label>
              <Input
                ref={nameInputRef}
                id="account_full_name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nombre y apellido"
                className={cn(CONTROL_CLASS, "text-center font-semibold")}
              />
            </div>
          ) : (
            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-foreground truncate max-w-full">
              {fullName.trim() || "Tu nombre"}
            </h1>
          )}

          <p className="text-sm text-muted-foreground truncate max-w-full">
            {saved.email}
          </p>

          <Badge
            variant="secondary"
            className="text-xs font-medium px-2.5 py-0.5 rounded-full"
          >
            {roleLabel}
          </Badge>

          {isEditing && avatarUrl && (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving || isUploadingAvatar}
              onClick={() => setAvatarUrl("")}
              className="mt-1 min-h-12 px-3 rounded-xl text-xs text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
            >
              <Trash2 aria-hidden="true" className="size-3.5 shrink-0" />
              <span>Quitar foto</span>
            </Button>
          )}
        </div>

        {/* Botón de acción principal */}
        <div className="w-full flex items-center gap-2">
          {isEditing ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={handleCancelEdit}
                className="min-h-12 flex-1 rounded-xl cursor-pointer"
              >
                <X aria-hidden="true" className="size-4 shrink-0" />
                <span>Cancelar</span>
              </Button>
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
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={handleStartEditing}
              className="h-10 w-full rounded-xl border-primary/25 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary cursor-pointer"
            >
              <Pencil aria-hidden="true" className="size-4 shrink-0" />
              <span>Editar perfil</span>
            </Button>
          )}
        </div>
      </section>

      {/* Sección 1: Mi empresa */}
      {!isEditing && (
        <section aria-labelledby="account-company-heading" className="space-y-2">
          <h2
            id="account-company-heading"
            className="text-xs font-semibold text-muted-foreground px-1"
          >
            Mi empresa
          </h2>
          <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
            <Link
              href="/dashboard/company/profile"
              className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left hover:bg-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Building2 aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground truncate">
                  {companyName?.trim() || "Perfil de empresa"}
                </span>
                <span className="block text-xs text-muted-foreground truncate">
                  Perfil, logo y datos de la empresa
                </span>
              </div>
              <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            </Link>

            <Link
              href="/dashboard/company/employees"
              className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left hover:bg-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Users aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground truncate">
                  Empleados
                </span>
                <span className="block text-xs text-muted-foreground truncate">
                  Directorio y estatus del equipo
                </span>
              </div>
              <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            </Link>
          </div>
        </section>
      )}

      {/* Sección 2: Contacto */}
      <section aria-labelledby="account-contact-heading" className="space-y-2">
        <h2
          id="account-contact-heading"
          className="text-xs font-semibold text-muted-foreground px-1"
        >
          Contacto
        </h2>
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          {isEditing ? (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="account_phone" className={LABEL_CLASS}>
                  Teléfono / WhatsApp
                </Label>
                <Input
                  ref={phoneInputRef}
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
          ) : (
            <div className="divide-y divide-border/60">
              <button
                type="button"
                onClick={handleEditPhone}
                className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left hover:bg-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <Phone
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0",
                    whatsappNumber.trim() ? "text-muted-foreground" : "text-primary"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">
                    Teléfono / WhatsApp
                  </span>
                  {whatsappNumber.trim() ? (
                    <span className="block text-sm font-medium text-foreground truncate">
                      {whatsappNumber.trim()}
                    </span>
                  ) : (
                    <span className="block text-sm font-semibold text-primary truncate">
                      + Agregar número
                    </span>
                  )}
                </div>
                {whatsappNumber.trim() && (
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
                )}
              </button>

              <Link
                href="/dashboard/company/account/location"
                aria-label={`Editar ubicación: ${location.trim() || "Sin registrar"}`}
                className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left hover:bg-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <MapPin aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">
                    Ciudad / Ubicación
                  </span>
                  <span className="block text-sm font-medium text-foreground truncate">
                    {location.trim() || "Agregar ubicación en el mapa"}
                  </span>
                </div>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground shrink-0"
                />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Sección 3: Cuenta */}
      {!isEditing && (
        <section aria-labelledby="account-security-heading" className="space-y-2">
          <h2
            id="account-security-heading"
            className="text-xs font-semibold text-muted-foreground px-1"
          >
            Cuenta
          </h2>
          <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
            <button
              type="button"
              onClick={() => openSettings("account")}
              className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left hover:bg-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Lock aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground truncate">
                  Cambiar contraseña
                </span>
                <span className="block text-xs text-muted-foreground truncate">
                  Actualiza tu clave y seguridad de acceso
                </span>
              </div>
              <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openSettings("notifications")}
              className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left hover:bg-accent/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Bell aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground truncate">
                  Notificaciones
                </span>
                <span className="block text-xs text-muted-foreground truncate">
                  Preferencias de avisos y alertas
                </span>
              </div>
              <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* Abajo de todo: botón de cerrar sesión */}
      <Button
        type="button"
        variant="outline"
        onClick={handleLogout}
        className="w-full min-h-12 rounded-xl bg-card border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
      >
        <LogOut aria-hidden="true" className="size-4 shrink-0" />
        <span>Cerrar sesión</span>
      </Button>
    </form>

    <CompanySettingsModal
      open={isSettingsOpen}
      onOpenChange={setIsSettingsOpen}
      defaultSection={settingsSection}
    />
    </>
  );
}
