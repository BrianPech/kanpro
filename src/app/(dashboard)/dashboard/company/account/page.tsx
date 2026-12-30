import * as React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { getCompanyUserAccount } from "@/modules/company/services/company-account.service";
import { CompanyAccountForm } from "@/modules/company/components/company-account-form";
import type { CompanyMemberRole } from "@/modules/company/schemas/tenant.schema";

const COMPANY_ROLE_LABELS: Record<CompanyMemberRole, string> = {
  owner: "Propietario",
  admin: "Administrador",
  recruiter: "Reclutador",
  area_leader: "Líder de área",
  viewer: "Consulta",
};

export default async function CompanyAccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ activeCompanyRole, activeCompany }, account] = await Promise.all([
    getDashboardSession(),
    getCompanyUserAccount(supabase, user.id, {
      email: user.email,
      fullName:
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : null,
      avatarUrl:
        typeof user.user_metadata?.avatar_url === "string"
          ? user.user_metadata.avatar_url
          : null,
      locationLat: user.user_metadata?.location_lat,
      locationLng: user.user_metadata?.location_lng,
    }),
  ]);

  const roleLabel = activeCompanyRole
    ? COMPANY_ROLE_LABELS[activeCompanyRole]
    : "Cuenta de empresa";

  return (
    <div className="w-full pb-12 font-sans animate-in fade-in duration-300">
      <CompanyAccountForm
        initialAccount={account}
        roleLabel={roleLabel}
        companyName={activeCompany?.companyName}
      />
    </div>
  );
}
