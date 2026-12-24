import { describe, test, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { CompanyAreasService } from "@/modules/company/services/company-areas";
import { CompanyLeavesService, type CompanyLeaveRow } from "@/modules/company/services/company-leaves";
import { CompanyIncidentsService } from "@/modules/company/services/company-incidents";
import type { LeavesRepository } from "@/modules/company/repositories/leaves.repository";
import type { IncidentsRepository, IncidentRow } from "@/modules/company/repositories/incidents.repository";

interface MockDept {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  color: string | null;
  manager_name: string | null;
  manager_user_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface MockMember {
  company_id: string;
  user_id: string;
  role: string;
}

interface MockNotification {
  user_id: string;
  title: string;
  description: string;
  type: string;
}

function createAreaLeaderSupabaseMock() {
  const departments: MockDept[] = [
    {
      id: "dept-cocina",
      company_id: "comp-1",
      name: "Cocina",
      description: null,
      color: "#6366f1",
      manager_name: "Chef Carlos",
      manager_user_id: "user-jefe-cocina",
      is_active: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "dept-recepcion",
      company_id: "comp-1",
      name: "Recepción",
      description: null,
      color: "#3b82f6",
      manager_name: null,
      manager_user_id: null,
      is_active: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];

  const employees = [
    {
      id: "emp-cocina-1",
      company_id: "comp-1",
      employee_id: "user-emp-cocina",
      full_name: "Ana Cocina",
      job_title: "Cocinera",
      department: "Cocina",
      department_id: "dept-cocina",
      avatar_url: null,
      email: "ana@hotel.mx",
      status: "active",
      hire_date: "2024-01-01",
    },
    {
      id: "emp-recep-1",
      company_id: "comp-1",
      employee_id: "user-emp-recep",
      full_name: "Luis Recepción",
      job_title: "Recepcionista",
      department: "Recepción",
      department_id: "dept-recepcion",
      avatar_url: null,
      email: "luis@hotel.mx",
      status: "active",
      hire_date: "2024-01-01",
    },
    {
      id: "emp-jefe-cocina",
      company_id: "comp-1",
      employee_id: "user-jefe-cocina",
      full_name: "Chef Carlos",
      job_title: "Chef Ejecutivo",
      department: "Cocina",
      department_id: "dept-cocina",
      avatar_url: null,
      email: "carlos@hotel.mx",
      status: "active",
      hire_date: "2023-01-01",
    },
  ];

  const members: MockMember[] = [
    { company_id: "comp-1", user_id: "user-owner", role: "owner" },
    { company_id: "comp-1", user_id: "user-jefe-cocina", role: "area_leader" },
  ];

  const notifications: MockNotification[] = [];

  const client = {
    from: (table: string) => {
      if (table === "company_profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "comp-1",
                  leave_approval_config: { approvalMode: "two_step" },
                  payroll_impact_config: null,
                },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "company_departments") {
        return {
          select: () => {
            const filters: Array<(d: MockDept) => boolean> = [];
            const chain = {
              eq: (col: string, val: unknown) => {
                filters.push((d) => (d as unknown as Record<string, unknown>)[col] === val);
                return chain;
              },
              neq: (col: string, val: unknown) => {
                filters.push((d) => (d as unknown as Record<string, unknown>)[col] !== val);
                return chain;
              },
              ilike: (col: string, val: string) => {
                filters.push(
                  (d) =>
                    String((d as unknown as Record<string, unknown>)[col] ?? "").toLowerCase() ===
                    val.toLowerCase()
                );
                return chain;
              },
              limit: (n: number) => Promise.resolve({ data: departments.filter((d) => filters.every((f) => f(d))).slice(0, n), error: null }),
              maybeSingle: async () => ({
                data: departments.find((d) => filters.every((f) => f(d))) ?? null,
                error: null,
              }),
              single: async () => {
                const found = departments.find((d) => filters.every((f) => f(d)));
                return found ? { data: found, error: null } : { data: null, error: { message: "not found" } };
              },
              then: (resolve: (val: { data: MockDept[]; error: null }) => void) =>
                resolve({ data: departments.filter((d) => filters.every((f) => f(d))), error: null }),
            };
            return chain;
          },
          insert: (payload: Partial<MockDept>) => ({
            select: () => ({
              single: async () => {
                const row: MockDept = {
                  id: `dept-${departments.length + 1}`,
                  company_id: payload.company_id!,
                  name: payload.name!,
                  description: payload.description ?? null,
                  color: payload.color ?? "#6366f1",
                  manager_name: payload.manager_name ?? null,
                  manager_user_id: payload.manager_user_id ?? null,
                  is_active: payload.is_active ?? true,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                };
                departments.push(row);
                return { data: row, error: null };
              },
            }),
          }),
          update: (patch: Partial<MockDept>) => ({
            eq: (_c1: string, companyId: string) => ({
              eq: (_c2: string, id: string) => ({
                select: () => ({
                  single: async () => {
                    const idx = departments.findIndex((d) => d.id === id && d.company_id === companyId);
                    if (idx < 0) return { data: null, error: { message: "not found" } };
                    departments[idx] = { ...departments[idx], ...patch };
                    return { data: departments[idx], error: null };
                  },
                }),
              }),
            }),
          }),
        };
      }

      if (table === "company_employees") {
        return {
          select: () => {
            const filters: Array<(e: (typeof employees)[number]) => boolean> = [];
            const chain = {
              eq: (col: string, val: unknown) => {
                filters.push((e) => (e as unknown as Record<string, unknown>)[col] === val);
                return chain;
              },
              in: (col: string, vals: unknown[]) => {
                filters.push((e) => vals.includes((e as unknown as Record<string, unknown>)[col]));
                return chain;
              },
              limit: () => chain,
              maybeSingle: async () => ({
                data: employees.find((e) => filters.every((f) => f(e))) ?? null,
                error: null,
              }),
            };
            return chain;
          },
        };
      }

      if (table === "company_members") {
        return {
          select: () => {
            const filters: Array<(m: MockMember) => boolean> = [];
            const chain = {
              eq: (col: string, val: unknown) => {
                filters.push((m) => (m as unknown as Record<string, unknown>)[col] === val);
                return chain;
              },
              in: (col: string, vals: unknown[]) => {
                filters.push((m) => vals.includes((m as unknown as Record<string, unknown>)[col]));
                return chain;
              },
              maybeSingle: async () => ({
                data: members.find((m) => filters.every((f) => f(m))) ?? null,
                error: null,
              }),
              then: (resolve: (val: { data: MockMember[]; error: null }) => void) =>
                resolve({ data: members.filter((m) => filters.every((f) => f(m))), error: null }),
            };
            return chain;
          },
          insert: async (payload: MockMember) => {
            members.push(payload);
            return { error: null };
          },
          delete: () => {
            const filters: Array<(m: MockMember) => boolean> = [];
            const chain = {
              eq: (col: string, val: unknown) => {
                filters.push((m) => (m as unknown as Record<string, unknown>)[col] === val);
                return chain;
              },
              then: (resolve: (val: { error: null }) => void) => {
                for (let i = members.length - 1; i >= 0; i--) {
                  if (filters.every((f) => f(members[i]))) members.splice(i, 1);
                }
                resolve({ error: null });
              },
            };
            return chain;
          },
        };
      }

      if (table === "notifications") {
        return {
          insert: async (payload: MockNotification | MockNotification[]) => {
            const rows = Array.isArray(payload) ? payload : [payload];
            notifications.push(...rows);
            return { error: null };
          },
        };
      }

      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      };
    },
  } as unknown as SupabaseClient<Database>;

  return { client, departments, members, notifications };
}

describe("Flujo y rol de Jefe de Área (area_leader)", () => {
  test("CompanyAreasService sincroniza y revoca membresía area_leader sin degradar owner/admin", async () => {
    const { client, members } = createAreaLeaderSupabaseMock();

    // Asignar a Luis Recepción como Jefe de Recepción -> debe agregar role='area_leader'
    const updated = await CompanyAreasService.updateDepartment(client, "comp-1", {
      id: "dept-recepcion",
      name: "Recepción",
      manager_user_id: "user-emp-recep",
    });

    expect(updated.manager_user_id).toBe("user-emp-recep");
    expect(updated.manager_name).toBe("Luis Recepción");
    expect(
      members.some((m) => m.user_id === "user-emp-recep" && m.role === "area_leader")
    ).toBe(true);

    // Desasignar a Luis Recepción -> sin otras áreas gestionadas, debe revocar area_leader
    await CompanyAreasService.updateDepartment(client, "comp-1", {
      id: "dept-recepcion",
      name: "Recepción",
      manager_user_id: null,
    });
    expect(members.some((m) => m.user_id === "user-emp-recep")).toBe(false);
    // El owner permanece intacto
    expect(members.some((m) => m.user_id === "user-owner" && m.role === "owner")).toBe(true);
  });

  test("CompanyLeavesService: area_leader emite Vo.Bo. solo en su área, notifica a RH y no puede aprobar como RH ni auto-aprobarse", async () => {
    const { client, notifications } = createAreaLeaderSupabaseMock();
    const store = new Map<string, CompanyLeaveRow>([
      [
        "leave-cocina",
        {
          id: "leave-cocina",
          company_id: "comp-1",
          employee_id: "emp-cocina-1",
          candidate_id: "user-emp-cocina",
          request_type: "permiso_con_goce",
          start_date: "2026-11-10",
          end_date: "2026-11-11",
          total_working_days: 2,
          reason: "Asunto personal",
          status: "pendiente",
          reviewed_at: null,
          reviewed_by: null,
          rejection_reason: null,
          created_at: "2026-11-01T00:00:00Z",
          updated_at: "2026-11-01T00:00:00Z",
          incident_id: null,
        },
      ],
      [
        "leave-recep",
        {
          id: "leave-recep",
          company_id: "comp-1",
          employee_id: "emp-recep-1",
          candidate_id: "user-emp-recep",
          request_type: "permiso_con_goce",
          start_date: "2026-11-10",
          end_date: "2026-11-11",
          total_working_days: 2,
          reason: "Asunto personal",
          status: "pendiente",
          reviewed_at: null,
          reviewed_by: null,
          rejection_reason: null,
          created_at: "2026-11-01T00:00:00Z",
          updated_at: "2026-11-01T00:00:00Z",
          incident_id: null,
        },
      ],
      [
        "leave-propia-jefe",
        {
          id: "leave-propia-jefe",
          company_id: "comp-1",
          employee_id: "emp-jefe-cocina",
          candidate_id: "user-jefe-cocina",
          request_type: "permiso_con_goce",
          start_date: "2026-11-12",
          end_date: "2026-11-12",
          total_working_days: 1,
          reason: "Día libre",
          status: "pendiente",
          reviewed_at: null,
          reviewed_by: null,
          rejection_reason: null,
          created_at: "2026-11-01T00:00:00Z",
          updated_at: "2026-11-01T00:00:00Z",
          incident_id: null,
        },
      ],
    ]);

    const repo: LeavesRepository = {
      getById: async (_cid, id) => store.get(id) ?? null,
      respond: async (_cid, id, patch) => {
        const next = { ...store.get(id)!, ...patch };
        store.set(id, next);
        return next;
      },
      create: async () => {
        throw new Error("unused");
      },
      listByCompany: async () => Array.from(store.values()),
      listByEmployeeAndPeriod: async () => [],
      listPending: async () => [],
      balanceUsedDays: async () => 0,
    };

    const service = new CompanyLeavesService(client, repo, "two_step");

    // 1. Jefe de Cocina intenta aprobar empleado de Recepción -> bloqueado
    await expect(
      service.respondToLeaveRequest(
        "comp-1",
        { requestId: "leave-recep", decision: "aprobada", actor: "area_leader" },
        { userId: "user-jefe-cocina", role: "area_leader" }
      )
    ).rejects.toThrow(/áreas asignadas/i);

    // 2. Jefe de Cocina intenta auto-aprobar su propia solicitud -> bloqueado
    await expect(
      service.respondToLeaveRequest(
        "comp-1",
        { requestId: "leave-propia-jefe", decision: "aprobada", actor: "area_leader" },
        { userId: "user-jefe-cocina", role: "area_leader" }
      )
    ).rejects.toThrow(/propia solicitud/i);

    // 3. Jefe de Cocina intenta colar actor='hr' -> servidor fuerza 'area_leader' y queda en visto_bueno
    const vobo = await service.respondToLeaveRequest(
      "comp-1",
      { requestId: "leave-cocina", decision: "aprobada", actor: "hr" },
      { userId: "user-jefe-cocina", role: "area_leader" }
    );
    expect(vobo.leave.status).toBe("visto_bueno");
    expect(
      notifications.some((n) => n.user_id === "user-owner" && n.type === "leave_visto_bueno_hr")
    ).toBe(true);

    // 4. RH (owner) aprueba definitivamente tras Vo.Bo.
    const final = await service.respondToLeaveRequest(
      "comp-1",
      { requestId: "leave-cocina", decision: "aprobada", actor: "hr" },
      { userId: "user-owner", role: "owner" }
    );
    expect(final.leave.status).toBe("aprobada");
  });

  test("CompanyIncidentsService: area_leader solo reporta en 'pendiente' y lee incidencias de su área", async () => {
    const { client, notifications } = createAreaLeaderSupabaseMock();
    const incidents: IncidentRow[] = [];

    const repo: IncidentsRepository = {
      create: async (_cid, payload) => {
        const row = {
          ...payload,
          id: `inc-${incidents.length + 1}`,
          created_at: "2026-11-10T12:00:00Z",
          updated_at: "2026-11-10T12:00:00Z",
        } as IncidentRow;
        incidents.push(row);
        return row;
      },
      updateStatus: async () => {
        throw new Error("unused");
      },
      delete: async () => undefined,
      getById: async () => null,
      markNotified: async () => undefined,
      listByCompany: async () => incidents,
      listByEmployeeAndPeriod: async () => [],
      listByPeriod: async () => [],
    };

    const service = new CompanyIncidentsService(client, repo);

    // Jefe de Cocina intenta reportar incidencia de empleado de Recepción -> bloqueado
    await expect(
      service.createIncident(
        "comp-1",
        {
          employeeId: "emp-recep-1",
          employeeName: "Luis Recepción",
          category: "retardo",
          title: "Retardo 20 min",
          description: "Llegó tarde al turno",
          status: "aprobado",
        },
        { userId: "user-jefe-cocina", role: "area_leader" }
      )
    ).rejects.toThrow(/áreas asignadas/i);

    // Jefe de Cocina reporta incidencia de Ana Cocina (aunque mande status='aprobado', se fuerza 'pendiente')
    const created = await service.createIncident(
      "comp-1",
      {
        employeeId: "emp-cocina-1",
        employeeName: "Ana Cocina",
        category: "retardo",
        title: "Retardo 15 min",
        description: "Llegó 15 min tarde",
        status: "aprobado",
      },
      { userId: "user-jefe-cocina", role: "area_leader" }
    );
    expect(created.status).toBe("pendiente");
    expect(
      notifications.some(
        (n) => n.user_id === "user-owner" && n.type === "incident_reported_area_leader"
      )
    ).toBe(true);

    // RH crea una incidencia en Recepción -> Jefe de Cocina NO debe verla en getCompanyIncidents
    await service.createIncident(
      "comp-1",
      {
        employeeId: "emp-recep-1",
        employeeName: "Luis Recepción",
        category: "falta_injustificada",
        title: "Falta recepción",
        description: "No se presentó",
      },
      { userId: "user-owner", role: "owner" }
    );

    const visibleToChef = await service.getCompanyIncidents("comp-1", new Date(), {
      userId: "user-jefe-cocina",
      role: "area_leader",
    });
    expect(visibleToChef).toHaveLength(1);
    expect(visibleToChef[0].department).toBe("Cocina");
  });
});
