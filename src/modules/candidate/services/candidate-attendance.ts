import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { CompanyAttendanceService } from "@/modules/company/services/company-attendance";
import {
  type EmployeeQrCheckInInput,
  type EmployeeQrCheckInResult,
} from "../schemas/employee-attendance.schema";
import { parseQrAttendancePayload } from "../utils/qr-attendance-parser";

export interface ActiveEmployeeMatch {
  id: string;
  company_id: string;
  full_name: string;
  email: string | null;
  employee_id: string | null;
  status: string;
}

export class CandidateAttendanceService {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Finds the active employee profile associated with the user account by auth ID or email.
   */
  async findActiveEmployee(
    userId: string,
    userEmail?: string | null,
    preferredCompanyId?: string | null
  ): Promise<ActiveEmployeeMatch | null> {
    // 1. Match by employee_id = userId (safe for multi-company)
    let queryById = this.supabase
      .from("company_employees")
      .select("id, company_id, full_name, email, employee_id, status")
      .eq("employee_id", userId)
      .eq("status", "active");

    if (preferredCompanyId) {
      queryById = queryById.eq("company_id", preferredCompanyId);
    }

    const { data: empById, error: errById } = await (
      typeof queryById.order === "function"
        ? queryById.order("created_at", { ascending: false }).limit(1)
        : queryById
    ).maybeSingle();

    if (!errById && empById) {
      return empById as ActiveEmployeeMatch;
    }

    // 2. Fallback: match by email = userEmail (only if no match by userId)
    if (userEmail) {
      let queryByEmail = this.supabase
        .from("company_employees")
        .select("id, company_id, full_name, email, employee_id, status")
        .eq("email", userEmail)
        .eq("status", "active");

      if (preferredCompanyId) {
        queryByEmail = queryByEmail.eq("company_id", preferredCompanyId);
      }

      const { data: empByEmail, error: errByEmail } = await (
        typeof queryByEmail.order === "function"
          ? queryByEmail.order("created_at", { ascending: false }).limit(1)
          : queryByEmail
      ).maybeSingle();

      if (!errByEmail && empByEmail) {
        return empByEmail as ActiveEmployeeMatch;
      }
    }

    return null;
  }

  /**
   * Processes a QR check-in / check-out for the active employee.
   * Distance and token validation are always enforced server-side in CompanyAttendanceService.
   */
  async recordQrCheckIn(
    employee: ActiveEmployeeMatch,
    input: EmployeeQrCheckInInput
  ): Promise<EmployeeQrCheckInResult> {
    const qrParams = parseQrAttendancePayload(input.qrUrlOrToken);

    if (!qrParams.token || !qrParams.token.trim()) {
      throw new Error("El código o enlace QR no contiene un token válido.");
    }

    const companyAttendanceService = new CompanyAttendanceService(this.supabase);

    const checkInResult = await companyAttendanceService.recordMobileCheckIn(
      employee.company_id,
      {
        employeeId: employee.id,
        actionType: "auto",
        method: "qr",
        qrToken: qrParams.token,
        coordinates: input.coordinates,
      }
    );

    const resolvedAction: "check_in" | "check_out" =
      checkInResult.actionType === "check_out" || checkInResult.actionTaken === "check_out"
        ? "check_out"
        : "check_in";

    return {
      timeStr: checkInResult.timeStr,
      isLate: checkInResult.isLate,
      delayMinutes: checkInResult.delayMinutes,
      employeeName: checkInResult.employeeName || employee.full_name,
      actionType: resolvedAction,
      branchName: qrParams.branchName,
      companyName: qrParams.companyName,
    };
  }
}
