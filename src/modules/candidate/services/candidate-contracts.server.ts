import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getCandidateContracts,
  type CandidateContractItem,
} from "./candidate-contracts";

function getOptionalAdminClient(): SupabaseClient<Database> | undefined {
  try {
    return createAdminClient();
  } catch {
    return undefined;
  }
}

export interface CandidateContractsPageData {
  contracts: CandidateContractItem[];
  candidateName: string;
  candidateRfc: string | null;
  candidateCurp: string | null;
}

export async function getCandidateContractsPageData(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<CandidateContractsPageData> {
  const adminClient = getOptionalAdminClient();

  const [contractsResult, { data: baseProfile }, { data: privateProfile }] =
    await Promise.all([
      getCandidateContracts(supabase, userId, adminClient),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("candidate_private_profiles")
        .select("rfc, curp")
        .eq("id", userId)
        .maybeSingle(),
    ]);

  return {
    contracts: contractsResult.contracts,
    candidateName: baseProfile?.full_name || "Candidato",
    candidateRfc: privateProfile?.rfc || null,
    candidateCurp: privateProfile?.curp || null,
  };
}
