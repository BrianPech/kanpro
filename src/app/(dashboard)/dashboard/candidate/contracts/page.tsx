import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCandidateContractsPageData } from "@/modules/candidate/services/candidate-contracts.server";
import { CandidateContractsView } from "@/modules/candidate/components/contracts/candidate-contracts-view";

export const dynamic = "force-dynamic";

export default async function CandidateContractsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const pageData = await getCandidateContractsPageData(supabase, user.id);

  return (
    <CandidateContractsView
      initialContracts={pageData.contracts}
      candidateName={pageData.candidateName}
      candidateRfc={pageData.candidateRfc}
      candidateCurp={pageData.candidateCurp}
    />
  );
}
