import { notFound, redirect } from "next/navigation";
import { getCompanyFullDiagnostic } from "@/modules/admin/services/company-360";
import { Company360View } from "@/modules/admin/components/company-360-view";

export const metadata = {
  title: "Detalle de Empresa | K'anPro Admin",
  description:
    "Consulta administrativa de empresa en K'anPro con control granular de permisos.",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function CompanyDiagnosticDetailPage({
  params,
}: PageProps) {
  const { id } = await params;

  if (!id) {
    redirect("/dashboard/admin/users");
  }

  const diagnostic = await getCompanyFullDiagnostic(id);

  if (!diagnostic) {
    notFound();
  }

  return <Company360View diagnostic={diagnostic} />;
}
