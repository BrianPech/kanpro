import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  CandidateIneScanner,
  type IneScanStep,
} from "@/modules/auth/components/candidate-ine-scanner";

export const metadata: Metadata = {
  title: "Escaneo de INE",
  description:
    "Escanea el frente y reverso de tu INE con la cámara de tu dispositivo.",
};

const VALID_STEPS: ReadonlySet<string> = new Set([
  "front-scan",
  "back-scan",
]);

interface CandidateIneScanPageProps {
  searchParams: Promise<{ step?: string }>;
}

export default async function CandidateIneScanPage({
  searchParams,
}: CandidateIneScanPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { step } = await searchParams;
  const initialStep: IneScanStep =
    step && VALID_STEPS.has(step) ? (step as IneScanStep) : "front-scan";

  return <CandidateIneScanner initialStep={initialStep} />;
}
