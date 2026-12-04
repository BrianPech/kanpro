import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEmployeePayrollReceipts } from "@/modules/candidate/services/candidate-payroll";
import { CandidatePayrollView } from "@/modules/candidate/components/payroll/candidate-payroll-view";

export const dynamic = "force-dynamic";

export default async function CandidatePayrollPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [receipts, { data: profile }] = await Promise.all([
    getEmployeePayrollReceipts(supabase, user.id),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
  ]);

  return (
    <CandidatePayrollView
      receipts={receipts}
      employeeName={profile?.full_name || "Colaborador"}
    />
  );
}
