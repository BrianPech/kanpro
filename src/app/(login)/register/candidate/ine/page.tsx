import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CandidateIneNotice } from "@/modules/auth/components/candidate-ine-notice";

export const metadata: Metadata = {
  title: "Ten tu INE a la mano",
  description:
    "Prepara tu INE para leer tus datos y configurar tu perfil de candidato en Kanpro.",
};

export default async function CandidateIneNoticePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <CandidateIneNotice />;
}
