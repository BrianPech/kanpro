import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { CompanyAreasView } from "@/modules/company/components/areas/company-areas-view";
import { CompanyAreasService } from "@/modules/company/services/company-areas";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";

export const metadata = {
  title: "Áreas & Departamentos",
  description:
    "Gestor de estructura organizacional, departamentos y áreas operativas de la empresa.",
};

export default async function CompanyAreasPage() {
  const [{ activeCompanyId }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const targetCompanyId = activeCompanyId || user.id;

  let initialDepartments: Awaited<ReturnType<typeof CompanyAreasService.getCompanyDepartments>> = [];
  let leaderCandidates: Array<{ userId: string; fullName: string; jobTitle: string | null }> = [];
  try {
    const [depts, empsRes] = await Promise.all([
      CompanyAreasService.getCompanyDepartments(supabase, targetCompanyId),
      supabase
        .from("company_employees")
        .select("employee_id, full_name, job_title")
        .eq("company_id", targetCompanyId)
        .in("status", ["active", "onboarding"])
        .not("employee_id", "is", null)
        .order("full_name", { ascending: true }),
    ]);
    initialDepartments = depts;
    leaderCandidates = (empsRes.data ?? []).flatMap((e) =>
      e.employee_id
        ? [{ userId: e.employee_id, fullName: e.full_name, jobTitle: e.job_title ?? null }]
        : []
    );
  } catch (err) {
    console.error("[CompanyAreasPage] Error loading initial departments:", err);
  }

  return (
    <CompanyAreasView
      initialDepartments={initialDepartments}
      leaderCandidates={leaderCandidates}
    />
  );
}
