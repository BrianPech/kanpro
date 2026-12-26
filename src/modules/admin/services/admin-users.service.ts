import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  AccountSegment,
  UserItem,
} from "../components/users-data-table";
import { SUB_ROLE_LABELS, type AdminSubRole } from "../types/staff";
import type { Database } from "@/types/supabase";

type UserRole = Database["public"]["Enums"]["user_role"];

function normalizeStatus(
  raw?: string | null
): "Activo" | "Suspendido" | "Inactivo" {
  const value = (raw || "active").toLowerCase().trim();
  if (value === "suspended" || value === "suspendido") return "Suspendido";
  if (value === "inactive" || value === "inactivo") return "Inactivo";
  return "Activo";
}

export async function getAdminUsersDirectory(): Promise<UserItem[]> {
  const adminClient = createAdminClient();

  const [profilesRes, companiesRes, employeesRes, staffRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select("id, full_name, email, role, status, is_verified, avatar_url, created_at")
      .order("created_at", { ascending: false }),
    adminClient
      .from("company_profiles")
      .select("id, owner_id, company_name, verification_status, subscription_plan"),
    adminClient
      .from("company_employees")
      .select("employee_id, company_id, job_title, status")
      .eq("status", "active"),
    adminClient
      .from("admin_staff_members")
      .select("profile_id, sub_role, department"),
  ]);

  const companyById = new Map<
    string,
    { id: string; companyName: string; plan: string; verified: boolean }
  >();
  const companyByOwnerId = new Map<
    string,
    { id: string; companyName: string; plan: string; verified: boolean }
  >();

  for (const c of companiesRes.data || []) {
    const info = {
      id: c.id,
      companyName: c.company_name || "Empresa sin nombre",
      plan: c.subscription_plan || "Plan gratuito",
      verified: c.verification_status === "approved",
    };
    companyById.set(c.id, info);
    if (c.owner_id) {
      companyByOwnerId.set(c.owner_id, info);
    }
  }

  const activeEmploymentByUserId = new Map<
    string,
    { companyName: string; jobTitle: string }
  >();
  for (const emp of employeesRes.data || []) {
    if (!emp.employee_id || activeEmploymentByUserId.has(emp.employee_id)) continue;
    const employer = emp.company_id ? companyById.get(emp.company_id) : undefined;
    activeEmploymentByUserId.set(emp.employee_id, {
      companyName: employer?.companyName || "Empresa registrada",
      jobTitle: emp.job_title || "Colaborador activo",
    });
  }

  const staffByProfileId = new Map<
    string,
    { subRoleLabel: string; department: string }
  >();
  for (const s of staffRes.data || []) {
    const subRoleKey = s.sub_role as AdminSubRole;
    const subRoleLabel =
      SUB_ROLE_LABELS[subRoleKey]?.label || "Administrador";
    staffByProfileId.set(s.profile_id, {
      subRoleLabel,
      department: s.department || "Plataforma",
    });
  }

  return (profilesRes.data || []).map((p) => {
    const role: UserRole = p.role;
    const ownedCompany =
      role === "company"
        ? companyById.get(p.id) || companyByOwnerId.get(p.id)
        : undefined;
    const employment =
      role === "candidate" ? activeEmploymentByUserId.get(p.id) : undefined;
    const staffInfo = role === "admin" ? staffByProfileId.get(p.id) : undefined;

    let segment: AccountSegment = "candidate";
    let contextTitle = "Bolsa de empleo";
    let contextSubtitle = p.is_verified ? "Identidad verificada" : "Sin verificar";
    let companyId: string | undefined;

    if (role === "admin") {
      segment = "admin";
      contextTitle = staffInfo?.subRoleLabel || "Administrador";
      contextSubtitle = staffInfo?.department || "Equipo interno K'anPro";
    } else if (role === "company") {
      segment = "owner";
      contextTitle = ownedCompany?.companyName || "Cuenta sin perfil de empresa";
      contextSubtitle = ownedCompany?.plan || "Sin configurar";
      companyId = ownedCompany?.id || p.id;
    } else if (employment) {
      segment = "employee";
      contextTitle = employment.companyName;
      contextSubtitle = employment.jobTitle;
    }

    const isVerified =
      role === "company"
        ? Boolean(ownedCompany?.verified || p.is_verified)
        : Boolean(p.is_verified);

    return {
      id: p.id,
      name: p.full_name || "Usuario K'anPro",
      email: p.email || "Sin correo",
      role,
      segment,
      status: normalizeStatus(p.status),
      isVerified,
      contextTitle,
      contextSubtitle,
      companyId,
      avatar: p.avatar_url || "",
      createdAt: p.created_at
        ? new Date(p.created_at).toLocaleDateString("es-MX", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "Reciente",
    };
  });
}
