import * as React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCompanyUserAccount } from "@/modules/company/services/company-account.service";
import { CompanyAccountForm } from "@/modules/company/components/company-account-form";

export default async function CompanyAccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const account = await getCompanyUserAccount(supabase, user.id, {
    email: user.email,
    fullName:
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null,
    avatarUrl:
      typeof user.user_metadata?.avatar_url === "string"
        ? user.user_metadata.avatar_url
        : null,
  });

  return (
    <div className="w-full pb-12 font-sans animate-in fade-in duration-300">
      <CompanyAccountForm initialAccount={account} />
    </div>
  );
}
