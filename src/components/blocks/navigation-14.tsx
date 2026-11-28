"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  KanproIsotype,
  Menu,
  X,
  type IconComponent,
} from "@/components/ui/icons";

const TRANSITION_EASE = [0.22, 1, 0.36, 1] as const;

export interface NavItem {
  icon: IconComponent;
  title: string;
  description: string;
  href?: string;
}

export interface FeaturedCard {
  tag: string;
  title: string;
  description: string;
  href?: string;
  ctaText?: string;
}

export interface NavCategory {
  items: NavItem[];
  featured: FeaturedCard;
}

export interface Navigation14Props {
  brandName?: string;
  brandHref?: string;
  categories?: Record<string, NavCategory>;
  directLinks?: Array<{ label: string; href: string }>;
  loginText?: string;
  loginHref?: string;
  primaryCtaText?: string;
  primaryCtaHref?: string;
  className?: string;
}

const DEFAULT_DIRECT_LINKS = [
  { label: "Plataforma", href: "#features" },
  { label: "Vacantes", href: "/dashboard/candidate/discovery" },
  { label: "Comparativa", href: "#comparativa" },
  { label: "Preguntas", href: "#faq" },
];

const FOCUS_VISIBLE_STYLES =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function Navigation14({
  brandName = "K’anPro",
  brandHref = "/",
  directLinks = DEFAULT_DIRECT_LINKS,
  loginText = "Iniciar sesión",
  loginHref = "/login",
  primaryCtaText = "Comenzar gratis",
  primaryCtaHref = "/register/company",
  className = "",
}: Navigation14Props) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [mobileMenuOpen]);

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-50 w-full bg-background/85 backdrop-blur-md transition-colors ${className}`}
    >
      <nav
        aria-label="Navegación principal"
        className="mx-auto grid h-20 w-full max-w-7xl grid-cols-[1fr_auto] items-center px-4 sm:px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8"
      >
        {/* Marca */}
        <div className="flex items-center justify-start">
          <Link
            href={brandHref}
            className={`group inline-flex min-h-11 items-center gap-2.5 rounded-xl pr-2 transition-opacity hover:opacity-90 ${FOCUS_VISIBLE_STYLES}`}
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs transition-transform duration-200 group-hover:scale-105">
              <KanproIsotype className="size-4.5" variant="white" />
            </span>
            <span className="font-sans text-lg font-bold tracking-tight text-foreground">
              {brandName}
            </span>
          </Link>
        </div>

        {/* Enlaces centrados (Desktop) */}
        <div className="hidden items-center justify-center gap-1 md:flex lg:gap-2">
          {directLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={`inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground ${FOCUS_VISIBLE_STYLES}`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Acciones (Desktop) */}
        <div className="hidden items-center justify-end gap-2 md:flex">
          <Link
            href={loginHref}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground ${FOCUS_VISIBLE_STYLES}`}
          >
            {loginText}
          </Link>
          <Link
            href={primaryCtaHref}
            className={`inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-2xs transition-all duration-150 hover:bg-primary-hover active:scale-[0.98] ${FOCUS_VISIBLE_STYLES}`}
          >
            {primaryCtaText}
          </Link>
        </div>

        {/* Botón de menú móvil */}
        <div className="flex items-center justify-end md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="nav-mobile-panel"
            aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            className={`flex size-12 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-muted/60 ${FOCUS_VISIBLE_STYLES}`}
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      {/* Menú móvil desplegable */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="nav-mobile-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: TRANSITION_EASE }}
            className="absolute top-full right-0 left-0 z-50 border-b border-border bg-background/98 shadow-xl backdrop-blur-xl md:hidden"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6">
              {directLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-12 items-center rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/60 ${FOCUS_VISIBLE_STYLES}`}
                >
                  {link.label}
                </Link>
              ))}

              <div className="mt-3 grid gap-2.5 border-t border-border pt-4">
                <Link
                  href={loginHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-12 items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted/50 ${FOCUS_VISIBLE_STYLES}`}
                >
                  {loginText}
                </Link>
                <Link
                  href={primaryCtaHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-12 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-2xs transition-colors hover:bg-primary-hover ${FOCUS_VISIBLE_STYLES}`}
                >
                  {primaryCtaText}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
