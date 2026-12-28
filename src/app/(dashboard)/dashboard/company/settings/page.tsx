import { CompanySettingsView } from "@/modules/company/components/settings-view";
import { CompanySettingsService } from "@/modules/company/services/company-settings";
import { createClient } from "@/lib/supabase/server";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { redirect } from "next/navigation";

export default async function CompanySettingsPage() {
  const [{ activeCompanyId }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const targetCompanyId = activeCompanyId || user.id;
  const { initialProfile, initialPauseState, initialInvoices } =
    await CompanySettingsService.getSettingsPageData(
      supabase,
      targetCompanyId,
      user.email || ""
    );

  return (
    <CompanySettingsView
      user={{ id: user.id, email: user.email || "" }}
      initialProfile={initialProfile}
      initialPauseState={initialPauseState}
      initialInvoices={initialInvoices}
    />
  );
}
