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

  const [receipts, { data: profile }, { data: activeEmp }] = await Promise.all([
    getEmployeePayrollReceipts(supabase, user.id),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase
      .from("company_employees")
      .select("base_salary_monthly, payment_frequency")
      .eq("employee_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <CandidatePayrollView
      receipts={receipts}
      employeeName={profile?.full_name || "Colaborador"}
      baseSalaryMonthly={
        activeEmp?.base_salary_monthly ? Number(activeEmp.base_salary_monthly) : null
      }
      paymentFrequency={activeEmp?.payment_frequency || null}
    />
  );
}
