import * as React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ImpersonationProvider } from "@/components/providers/impersonation-provider";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardTopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div
      className="min-h-screen bg-background font-sans"
      style={{ "--font-sans": "var(--font-geist-sans)" } as React.CSSProperties}
    >
      <ImpersonationProvider>{children}</ImpersonationProvider>
    </div>
  );
}
