import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ContractTemplateType } from "../types/contracts";
import type {
  ContractRecord,
  TerminationRecord,
  ActiveEmployeeOption,
  CompanyLegalInfo,
} from "../components/contracts-view";

function getOptionalAdminClient(): SupabaseClient<Database> | undefined {
  try {
    return createAdminClient();
  } catch {
    return undefined;
  }
}

interface RawContractEmployee {
  id: string;
  employee_id: string | null;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  curp: string | null;
  rfc: string | null;
}

interface RawContractCandidateProfile {
  id: string;
  profiles?:
    | {
        id: string;
        full_name: string | null;
        avatar_url: string | null;
        whatsapp_number: string | null;
        location: string | null;
      }
    | Array<{
        id: string;
        full_name: string | null;
        avatar_url: string | null;
        whatsapp_number: string | null;
        location: string | null;
      }>
    | null;
}

interface RawContractRow {
  id: string;
  folio: string | null;
  candidate_id: string | null;
  employee_name: string | null;
  job_title: string | null;
  department: string | null;
  contract_type: string | null;
  template_type: string | null;
  start_date: string;
  end_date: string | null;
  salary: number | string | null;
  payment_frequency: string | null;
  company_signed: boolean | null;
  company_signature_url: string | null;
  employee_signed: boolean | null;
  employee_signature_url: string | null;
  notes: string | null;
  status: string | null;
  company_employees?: RawContractEmployee | RawContractEmployee[] | null;
  candidate_profiles?:
    | RawContractCandidateProfile
    | RawContractCandidateProfile[]
    | null;
}

const VALID_TERMINATION_REASONS = [
  "Renuncia voluntaria",
  "Fin de contrato / Proyecto",
  "Despido justificado",
  "Mutuo acuerdo",
  "Abandono de empleo",
  "Otro",
] as const;

type TerminationReason = (typeof VALID_TERMINATION_REASONS)[number];

const VALID_CONTRACT_STATUSES = [
  "vigente",
  "proximo_a_vencer",
  "imminent",
  "en_firma",
] as const;

type ContractStatus = (typeof VALID_CONTRACT_STATUSES)[number];

const VALID_TEMPLATE_TYPES: readonly ContractTemplateType[] = [
  "indeterminado",
  "determinado",
  "periodo_prueba",
  "capacitacion_inicial",
  "honorarios",
];

function isValidTerminationReason(
  value: string | null
): value is TerminationReason {
  return (
    value !== null &&
    (VALID_TERMINATION_REASONS as readonly string[]).includes(value)
  );
}

function toContractStatus(value: string | null): ContractStatus {
  if (
    value !== null &&
    (VALID_CONTRACT_STATUSES as readonly string[]).includes(value)
  ) {
    return value as ContractStatus;
  }
  return "vigente";
}

function toTemplateType(value: string | null): ContractTemplateType {
  if (
    value !== null &&
    (VALID_TEMPLATE_TYPES as readonly string[]).includes(value)
  ) {
    return value as ContractTemplateType;
  }
  return "determinado";
}

export interface CompanyContractsPageData {
  realContracts: ContractRecord[];
  realTerminations: TerminationRecord[];
  activeEmployees: ActiveEmployeeOption[];
  companyInfo?: CompanyLegalInfo;
}

export async function getCompanyContractsPageData(
  supabase: SupabaseClient<Database>,
  companyId: string,
  fallbackOwnerId: string,
  injectedAdminClient?: SupabaseClient<Database>
): Promise<CompanyContractsPageData> {
  const [contractsRes, terminationsRes, activeEmpsRes, companyProfileRes] =
    await Promise.all([
      supabase
        .from("company_contracts")
        .select(
          `
          id,
          folio,
          candidate_id,
          employee_name,
          job_title,
          department,
          contract_type,
          template_type,
          start_date,
          end_date,
          salary,
          payment_frequency,
          company_signed,
          company_signature_url,
          employee_signed,
          employee_signature_url,
          notes,
          status,
          company_employees (
            id,
            employee_id,
            full_name,
            phone,
            avatar_url,
            curp,
            rfc
          ),
          candidate_profiles (
            id,
            profiles (
              id,
              full_name,
              avatar_url,
              whatsapp_number,
              location
            )
          )
        `
        )
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),

      supabase
        .from("company_employees")
        .select(
          `
          id,
          full_name,
          avatar_url,
          phone,
          job_title,
          department,
          termination_date,
          termination_reason,
          notes,
          base_salary_monthly,
          updated_at
        `
        )
        .eq("company_id", companyId)
        .eq("status", "terminated")
        .order("termination_date", { ascending: false, nullsFirst: false }),

      supabase
        .from("company_employees")
        .select(
          `
          id,
          employee_id,
          full_name,
          job_title,
          department,
          avatar_url,
          phone,
          rfc,
          curp,
          base_salary_monthly,
          payment_frequency
        `
        )
        .eq("company_id", companyId)
        .neq("status", "terminated")
        .order("full_name", { ascending: true }),

      supabase
        .from("company_profiles")
        .select(
          "company_name, legal_name, rfc, fiscal_address, legal_rep_name, owner_id"
        )
        .eq("id", companyId)
        .maybeSingle(),
    ]);

  const rawContracts = (contractsRes.data ?? []) as unknown as RawContractRow[];
  const rawActiveEmps = activeEmpsRes.data ?? [];
  const rawTerminations = terminationsRes.data ?? [];

  // Enrich candidate CURP/RFC/address via authorized adminClient when company owns the contract/employee
  const adminClient = injectedAdminClient ?? getOptionalAdminClient();
  const candidateIds = new Set<string>();
  for (const c of rawContracts) {
    const emp = Array.isArray(c.company_employees)
      ? c.company_employees[0]
      : c.company_employees;
    const candId = c.candidate_id || emp?.employee_id;
    if (candId) candidateIds.add(candId);
  }
  for (const e of rawActiveEmps) {
    if (e.employee_id) candidateIds.add(e.employee_id);
  }

  const privateMap = new Map<
    string,
    { curp: string | null; rfc: string | null }
  >();
  const locationMap = new Map<string, string | null>();
  if (adminClient && candidateIds.size > 0) {
    const ids = Array.from(candidateIds);
    const [{ data: privRows }, { data: profRows }] = await Promise.all([
      adminClient
        .from("candidate_private_profiles")
        .select("id, curp, rfc")
        .in("id", ids),
      adminClient.from("profiles").select("id, location").in("id", ids),
    ]);
    for (const r of privRows ?? []) {
      privateMap.set(r.id, { curp: r.curp, rfc: r.rfc });
    }
    for (const p of profRows ?? []) {
      locationMap.set(p.id, p.location);
    }
  }

  const now = new Date();
  const realContracts: ContractRecord[] = rawContracts.map((c) => {
    const emp = Array.isArray(c.company_employees)
      ? c.company_employees[0]
      : c.company_employees;
    const candProfile = Array.isArray(c.candidate_profiles)
      ? c.candidate_profiles[0]
      : c.candidate_profiles;
    const baseProfile = candProfile?.profiles
      ? Array.isArray(candProfile.profiles)
        ? candProfile.profiles[0]
        : candProfile.profiles
      : undefined;

    const targetCandId = c.candidate_id || emp?.employee_id || candProfile?.id;
    const priv = targetCandId ? privateMap.get(targetCandId) : undefined;
    const resolvedCurp = emp?.curp || priv?.curp || null;
    const resolvedRfc = emp?.rfc || priv?.rfc || null;
    const resolvedAddress =
      baseProfile?.location ||
      (targetCandId ? locationMap.get(targetCandId) : null) ||
      null;
    const noteHash =
      typeof c.notes === "string" && c.notes.includes("SHA256:")
        ? c.notes.slice(c.notes.indexOf("SHA256:")).trim()
        : null;

    const employeeName =
      c.employee_name?.trim() ||
      emp?.full_name ||
      baseProfile?.full_name ||
      "Empleado";
    const avatarUrl = emp?.avatar_url || baseProfile?.avatar_url || null;
    const phone = emp?.phone || baseProfile?.whatsapp_number || "";

    let daysRemaining = 999;
    let contractStatus = toContractStatus(c.status);
    const isIndeterminado = c.template_type === "indeterminado" || !c.end_date;

    if (!isIndeterminado && c.end_date) {
      const endDate = new Date(c.end_date);
      const diffMs = endDate.getTime() - now.getTime();
      daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      if (c.status !== "en_firma") {
        if (daysRemaining <= 7) {
          contractStatus = "imminent";
        } else if (daysRemaining <= 30) {
          contractStatus = "proximo_a_vencer";
        } else {
          contractStatus = "vigente";
        }
      }
    }

    return {
      id: c.id,
      folio: c.folio || `KAN-CTR-2026-${c.id.slice(0, 4).toUpperCase()}`,
      employeeId: emp?.id || candProfile?.id || c.id,
      employeeName,
      avatarUrl,
      phone,
      jobTitle: c.job_title || "Puesto General",
      department: c.department || "Operaciones",
      contractType: c.contract_type || "Contrato Laboral",
      templateType: toTemplateType(c.template_type),
      startDate: c.start_date,
      endDate: isIndeterminado ? "Indeterminado" : (c.end_date ?? "Indeterminado"),
      daysRemaining,
      salary: Number(c.salary) || 0,
      paymentFrequency: c.payment_frequency || "Quincenal",
      status: contractStatus,
      companySigned: Boolean(c.company_signed),
      employeeSigned: Boolean(c.employee_signed),
      companySignatureUrl: c.company_signature_url || null,
      employeeSignatureUrl: c.employee_signature_url || null,
      documentHash: noteHash,
      employeeCurp: resolvedCurp,
      employeeRfc: resolvedRfc,
      employeeAddress: resolvedAddress,
    };
  });

  const realTerminations: TerminationRecord[] = rawTerminations.map((emp) => {
    const reason: TerminationReason = isValidTerminationReason(
      emp.termination_reason
    )
      ? emp.termination_reason
      : "Renuncia voluntaria";
    const salary = Number(emp.base_salary_monthly) || 0;

    return {
      id: emp.id,
      employeeId: emp.id,
      employeeName: emp.full_name || "Empleado",
      avatarUrl: emp.avatar_url || null,
      phone: emp.phone || undefined,
      jobTitle: emp.job_title || "Puesto General",
      department: emp.department || "Operaciones",
      terminationDate:
        emp.termination_date ||
        emp.updated_at?.split("T")[0] ||
        new Date().toISOString().split("T")[0],
      reason,
      notes: emp.notes || undefined,
      severanceStatus: "finiquitado",
      severanceAmount: Math.round(salary * 0.75),
    };
  });

  const activeEmployees: ActiveEmployeeOption[] = rawActiveEmps.map((emp) => {
    const priv = emp.employee_id ? privateMap.get(emp.employee_id) : undefined;
    return {
      id: emp.id,
      name: emp.full_name,
      jobTitle: emp.job_title,
      department: emp.department || "Operaciones",
      avatarUrl: emp.avatar_url || null,
      phone: emp.phone || undefined,
      rfc: emp.rfc || priv?.rfc || undefined,
      curp: emp.curp || priv?.curp || undefined,
      baseSalary: emp.base_salary_monthly
        ? Number(emp.base_salary_monthly)
        : undefined,
    };
  });

  let companyInfo: CompanyLegalInfo | undefined;
  if (companyProfileRes.data) {
    let legalRep = companyProfileRes.data.legal_rep_name?.trim() || "";
    if (!legalRep) {
      const ownerId = companyProfileRes.data.owner_id || fallbackOwnerId;
      const { data: ownerProf } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", ownerId)
        .maybeSingle();
      legalRep = ownerProf?.full_name?.trim() || "Representante Legal";
    }

    companyInfo = {
      name:
        companyProfileRes.data.legal_name ||
        companyProfileRes.data.company_name ||
        "Empresa Contratante",
      rfc: companyProfileRes.data.rfc || "XAXX010101000",
      address:
        companyProfileRes.data.fiscal_address ||
        "Domicilio fiscal registrado en Quintana Roo, México",
      legalRepName: legalRep,
    };
  }

  return {
    realContracts,
    realTerminations,
    activeEmployees,
    companyInfo,
  };
}
