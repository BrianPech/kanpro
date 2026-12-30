import React from "react";
import Image from "next/image";
import Link from "next/link";

interface AuthShellProps {
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  hideHeaderLogo?: boolean;
  hideFooter?: boolean;
  alignTop?: boolean;
  topAccent?: boolean;
  children: React.ReactNode;
}

export function AuthShell({
  headerLeft,
  headerRight,
  hideHeaderLogo = false,
  hideFooter = false,
  alignTop = false,
  topAccent = false,
  children,
}: AuthShellProps) {
  return (
    <div className="relative min-h-dvh w-full bg-background text-foreground flex flex-col justify-between overflow-y-auto font-sans selection:bg-primary/20">
      {topAccent && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-primary/10 via-primary/[0.04] to-transparent"
        />
      )}

      {/* Cabecera */}
      <header className="relative z-10 w-full flex items-center justify-between gap-2 px-4 py-3 sm:px-8 sm:py-5 lg:px-12 shrink-0">
        {headerLeft ? (
          headerLeft
        ) : !hideHeaderLogo ? (
          <Link
            href="/"
            aria-label="K'anPro - Ir al inicio"
            className="inline-flex items-center min-h-12 shrink-0 select-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <span className="relative block h-[43.667px] w-[117.087px]">
              <Image
                src="/images/kanpro-mark-light.svg"
                alt=""
                width={34}
                height={38}
                priority
                className="absolute left-0 top-0 h-[38.261px] w-[34.435px] dark:hidden"
              />
              <Image
                src="/images/kanpro-mark-dark.svg"
                alt=""
                width={34}
                height={38}
                priority
                className="absolute left-0 top-0 h-[38.261px] w-[34.435px] hidden dark:block"
              />
              <span className="absolute left-[42.09px] top-[14.67px] text-[24.232px] font-semibold leading-none whitespace-nowrap tracking-normal">
                <span className="text-[#0b0b0b] dark:text-white">an </span>
                <span className="text-link">Pro</span>
              </span>
            </span>
          </Link>
        ) : (
          <div />
        )}

        {headerRight}
      </header>

      {/* Área principal */}
      <main className="relative z-10 w-full flex-1 flex flex-col items-center px-4 py-2 sm:py-8">
        <div
          className={
            alignTop
              ? "w-full flex flex-col items-center pt-1 pb-8"
              : "w-full flex flex-col items-center my-auto pb-6 sm:pb-10"
          }
        >
          {children}
        </div>
      </main>

      {/* Pie de página */}
      {!hideFooter && (
        <footer className="w-full flex flex-col sm:flex-row items-center justify-between gap-1 sm:gap-2 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-8 lg:px-12 text-xs leading-4 text-muted-foreground shrink-0">
          <p className="font-normal">
            © 2026 K&apos;anPro. México.
          </p>
          <nav
            aria-label="Enlaces legales y soporte"
            className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 sm:gap-5 font-normal text-muted-foreground"
          >
            <Link
              href="/privacy"
              className="min-h-10 inline-flex items-center px-1.5 hover:text-foreground hover:underline underline-offset-4 transition-colors"
            >
              Aviso de privacidad
            </Link>
            <Link
              href="/terms"
              className="min-h-10 inline-flex items-center px-1.5 hover:text-foreground hover:underline underline-offset-4 transition-colors"
            >
              Términos
            </Link>
            <Link
              href="/contact"
              className="min-h-10 inline-flex items-center px-1.5 hover:text-foreground hover:underline underline-offset-4 transition-colors"
            >
              Soporte
            </Link>
          </nav>
        </footer>
      )}
    </div>
  );
}
