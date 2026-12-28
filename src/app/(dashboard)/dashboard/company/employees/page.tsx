import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { CompanyEmployeesView } from "@/modules/company/components/company-employees-view";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { CompanyEmployeeService } from "@/modules/company/services/company-service";

export const metadata = {
  title: "Empleados",
  description: "Gestión operativa, estatus laboral y expedientes del personal de la empresa.",
};

export default async function CompanyEmployeesPage() {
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
  const { employees, invitations, companyDepartments } =
    await CompanyEmployeeService.getEmployeesPageData(supabase, targetCompanyId);

  return (
    <CompanyEmployeesView
      userId={targetCompanyId}
      initialEmployees={employees}
      initialInvitations={invitations}
      companyDepartments={companyDepartments}
    />
  );
}
