"use client";

import React from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Briefcase01Icon,
  Building03Icon,
  UserAccountIcon,
} from "@hugeicons/core-free-icons";

const PROFILE_OPTIONS = [
  {
    id: "candidate",
    title: "Candidato",
    description: "Busca empleo",
    href: "/register/candidate",
    icon: Briefcase01Icon,
  },
  {
    id: "company",
    title: "Empresa",
    description: "Publica vacantes",
    href: "/register/company",
    icon: Building03Icon,
  },
  {
    id: "independent",
    title: "Independiente",
    description: "Ofrece tus servicios",
    href: "/register/candidate?profile=independent",
    icon: UserAccountIcon,
  },
] as const;

export function RegisterOptions() {
  return (
    <div className="w-full max-w-[432px] flex flex-col gap-6">
      {/* Título e instrucciones alineados a la izquierda */}
      <div className="flex flex-col items-start text-left gap-1">
        <h1 className="text-[28px] sm:text-[32px] font-semibold leading-tight tracking-[-0.6px] text-foreground whitespace-nowrap">
          Crea tu cuenta
        </h1>
        <p className="text-sm sm:text-base font-normal leading-5 text-muted-foreground">
          ¿Qué quieres hacer?
        </p>
      </div>

      {/* Perfiles de registro: tarjetas compactas y horizontales sin preselección */}
      <div className="flex flex-col gap-3 w-full">
        {PROFILE_OPTIONS.map((profile) => (
          <Link
            key={profile.id}
            href={profile.href}
            className="group min-h-[84px] w-full rounded-2xl border border-border bg-card px-4 py-4 flex items-center gap-4 transition-colors active:border-primary active:bg-muted/60 sm:hover:border-primary/60 focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <div className="size-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <HugeiconsIcon
                icon={profile.icon}
                size={22}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
              <h2 className="text-base font-semibold leading-6 text-foreground truncate">
                {profile.title}
              </h2>
              <p className="text-sm font-normal leading-5 text-muted-foreground truncate">
                {profile.description}
              </p>
            </div>

            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={20}
              strokeWidth={1.8}
              aria-hidden="true"
              className="text-muted-foreground shrink-0 transition-transform sm:group-hover:translate-x-0.5"
            />
          </Link>
        ))}
      </div>
    </div>
  );
}
