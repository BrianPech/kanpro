import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { CompanyProfileForm } from "@/modules/company/components/company-profile-form";
import { getCompanyProfileData } from "@/modules/company/services/company-dashboard";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";

export default async function CompanyProfilePage() {
  const [{ activeCompanyId }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);
  const data = await getCompanyProfileData(supabase, {
    companyId: activeCompanyId,
  });

  if (!data) return null;

  const { profile, userId, companyId, activeVacanciesCount, activeVacancies } = data;

  return (
    <div className="w-full pb-12 font-sans animate-in fade-in duration-300">
      <CompanyProfileForm
        initialProfile={profile || {}}
        userId={companyId || userId}
        companyId={companyId}
        activeVacanciesCount={activeVacanciesCount}
        activeVacancies={activeVacancies}
      />
    </div>
  );
}
