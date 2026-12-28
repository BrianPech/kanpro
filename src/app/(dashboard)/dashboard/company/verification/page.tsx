import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { CompanyVerificationView } from "@/modules/company/components/company-verification-view";
import { getCompanyVerificationServerData } from "@/modules/company/services/company-verification.server";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { redirect } from "next/navigation";

export default async function CompanyVerificationPage() {
  const [{ activeCompanyId }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);
  const data = await getCompanyVerificationServerData(supabase, activeCompanyId);

  if (!data) {
    redirect("/dashboard/company");
  }

  return (
    <div className="w-full pb-12 font-sans animate-in fade-in duration-300">
      <CompanyVerificationView
        userId={data.companyId}
        initialData={data.verificationData}
      />
    </div>
  );
}
