import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CandidateRegistrationComplete } from "@/modules/auth/components/candidate-registration-complete";

export const metadata: Metadata = {
  title: "Tu cuenta está lista",
  description:
    "Ya puedes explorar vacantes y completar tu currículum desde Mi perfil en Kanpro.",
};

export default async function CandidateRegistrationCompletePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CandidateRegistrationComplete />;
}
