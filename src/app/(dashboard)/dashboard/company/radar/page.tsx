import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { CandidateRadarView } from "@/modules/company/components/radar/candidate-radar-view";
import { CompanyRadarService } from "@/modules/company/services/company-radar.service";

export const dynamic = "force-dynamic";

export default async function CandidateRadarPage() {
  const [{ activeCompanyId }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const targetCompanyId = activeCompanyId || user.id;
  const { candidates, companyCity, vacancies } =
    await CompanyRadarService.getRadarPageData(supabase, targetCompanyId);

  return (
    <CandidateRadarView
      candidates={candidates}
      companyCity={companyCity}
      vacancies={vacancies}
    />
  );
}
