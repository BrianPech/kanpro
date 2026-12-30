import * as React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCompanyUserAccount } from "@/modules/company/services/company-account.service";
import { CompanyAccountLocationPicker } from "@/modules/company/components/company-account-location-picker";

export default async function CompanyAccountLocationPage() {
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
    locationLat: user.user_metadata?.location_lat,
    locationLng: user.user_metadata?.location_lng,
  });

  return <CompanyAccountLocationPicker initialAccount={account} />;
}
