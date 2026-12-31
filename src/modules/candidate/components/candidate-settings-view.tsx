"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  Bookmark,
  ChevronRight,
  FileText,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  SlidersHorizontal,
} from "@/components/ui/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  candidateProfileService,
  formatCandidateAddress,
  getCandidateInitials,
  type CandidateProfileData,
} from "../services/candidate-profile";

export function CandidateSettingsView() {
  const [profile, setProfile] = React.useState<CandidateProfileData | null>(
    null
  );
  const [fallbackEmail, setFallbackEmail] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function loadProfile() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          setIsLoading(false);
          return;
        }

        setFallbackEmail(user.email || "");
        const data = await candidateProfileService.getProfile(user.id);
        if (!active) return;
        setProfile(data);
      } catch (err) {
        console.error("Error loading candidate profile:", err);
        if (active) {
          setLoadError(
            "No pudimos cargar tu información. Intenta recargar la página."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const displayName = profile?.full_name?.trim() || "Tu nombre";
  const displayEmail = profile?.email?.trim() || fallbackEmail;
  const initials = getCandidateInitials(profile?.full_name, displayEmail);
  const phoneValue = profile?.whatsapp_number?.trim() || "";
  const address = formatCandidateAddress(profile);
  const locationValue = [address.line1, address.line2]
    .filter(Boolean)
    .join(", ");

  const handleLogout = () => {
    window.location.href = "/auth/logout";
  };

  if (isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="Cargando perfil"
        className="w-full max-w-md mx-auto flex flex-col gap-6 pb-8"
      >
        <div className="flex flex-col items-center gap-3 pt-2">
          <Skeleton className="size-24 rounded-full" />
          <Skeleton className="h-7 w-44 rounded" />
          <Skeleton className="h-4 w-52 rounded" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-12 w-full rounded-xl mt-1" />
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-6 pb-8 font-sans">
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      {/* Bloque superior centrado: Avatar, Nombre, Correo, Rol y Editar perfil */}
      <section className="flex flex-col items-center text-center gap-4 pt-1">
        <Avatar className="size-24 rounded-full ring-4 ring-background border border-border/70 shrink-0 after:hidden">
          {profile?.avatar_url ? (
            <AvatarImage
              src={profile.avatar_url}
              alt={displayName}
              className="object-cover"
            />
          ) : null}
          <AvatarFallback className="rounded-full bg-primary/10 text-primary text-2xl font-semibold">
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="flex flex-col items-center gap-1.5 min-w-0 w-full">
          <h1 className="text-2xl font-semibold leading-tight tracking-tight text-foreground truncate max-w-full">
            {displayName}
          </h1>

          {displayEmail && (
            <p className="text-sm text-muted-foreground truncate max-w-full">
              {displayEmail}
            </p>
          )}

          <Badge
            variant="secondary"
            className="text-xs font-medium px-2.5 py-0.5 rounded-full"
          >
            Candidato
          </Badge>
        </div>

        <Button
          nativeButton={false}
          variant="outline"
          render={<Link href="/dashboard/candidate/profile/edit" />}
          className="h-12 md:h-10 w-full rounded-xl border-primary/25 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary cursor-pointer"
        >
          <Pencil aria-hidden="true" className="size-4 shrink-0" />
          <span>Editar perfil</span>
        </Button>
      </section>

      {/* Sección 1: Mi perfil laboral */}
      <section
        aria-labelledby="candidate-career-heading"
        className="space-y-2"
      >
        <h2
          id="candidate-career-heading"
          className="text-xs font-semibold text-muted-foreground px-1"
        >
          Mi perfil laboral
        </h2>
        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
          <Link
            href="/dashboard/candidate/profile/cv"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <FileText
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Mi currículum
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                Experiencia, estudios y habilidades
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>

          <Link
            href="/dashboard/candidate/documents"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <FileText
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Mis documentos
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                CV en PDF y documentos de identidad
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>

          <Link
            href="/dashboard/candidate/profile/saved"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Bookmark
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Vacantes guardadas
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                Ofertas que marcaste para después
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>

          <Link
            href="/dashboard/candidate/profile/preferences"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <SlidersHorizontal
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Preferencias de empleo
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                Puestos, zonas, sueldo y modalidad
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>
        </div>
      </section>

      {/* Sección 2: Contacto */}
      <section
        aria-labelledby="candidate-contact-heading"
        className="space-y-2"
      >
        <h2
          id="candidate-contact-heading"
          className="text-xs font-semibold text-muted-foreground px-1"
        >
          Contacto
        </h2>
        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
          <Link
            href="/dashboard/candidate/profile/edit"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Phone
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0",
                phoneValue ? "text-muted-foreground" : "text-primary"
              )}
            />
            <div className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">
                Teléfono / WhatsApp
              </span>
              {phoneValue ? (
                <span className="block text-sm font-medium text-foreground truncate">
                  {phoneValue}
                </span>
              ) : (
                <span className="block text-sm font-semibold text-primary truncate">
                  + Agregar número
                </span>
              )}
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>

          <Link
            href="/dashboard/candidate/profile/edit"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <MapPin
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0",
                locationValue ? "text-muted-foreground" : "text-primary"
              )}
            />
            <div className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">
                Ubicación
              </span>
              {locationValue ? (
                <span className="block text-sm font-medium text-foreground truncate">
                  {locationValue}
                </span>
              ) : (
                <span className="block text-sm font-semibold text-primary truncate">
                  + Agregar ubicación
                </span>
              )}
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>
        </div>
      </section>

      {/* Sección 3: Cuenta */}
      <section
        aria-labelledby="candidate-account-heading"
        className="space-y-2"
      >
        <h2
          id="candidate-account-heading"
          className="text-xs font-semibold text-muted-foreground px-1"
        >
          Cuenta
        </h2>
        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
          <Link
            href="/dashboard/candidate/settings"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Lock
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Configuración y seguridad
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                Correo de acceso, contraseña y sesiones
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>

          <Link
            href="/dashboard/candidate/inbox"
            className="w-full min-h-14 px-4 py-3 flex items-center gap-3 text-left active:bg-muted sm:hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Bell
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground truncate">
                Notificaciones
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                Tus avisos y alertas recientes
              </span>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>
        </div>
      </section>

      {/* Abajo de todo: botón de cerrar sesión con fondo blanco consistente */}
      <Button
        type="button"
        variant="outline"
        onClick={handleLogout}
        className="w-full min-h-12 rounded-xl bg-card border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
      >
        <LogOut aria-hidden="true" className="size-4 shrink-0" />
        <span>Cerrar sesión</span>
      </Button>
    </div>
  );
}
