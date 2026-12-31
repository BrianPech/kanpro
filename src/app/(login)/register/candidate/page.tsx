import type { Metadata } from "next";
import { CandidateRegisterForm } from "@/modules/auth/components/candidate-register-form";
import type { CandidateRegistrationIntent } from "@/modules/auth/schemas/register.schema";

export const metadata: Metadata = {
  title: "Crea tu cuenta",
  description:
    "Crea tu cuenta en K'anPro para buscar empleo o contratar profesionales independientes.",
};

export default async function CandidateRegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawIntent =
    typeof params.intent === "string" ? params.intent : undefined;
  const initialIntent: CandidateRegistrationIntent =
    rawIntent === "hire_services" ? "hire_services" : "job_seeker";

  return <CandidateRegisterForm initialIntent={initialIntent} />;
}
