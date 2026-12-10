/**
 * PRUEBAS DE INTEGRACIÓN REALES — FASE 1 SEGURIDAD, RLS Y RPC (Módulo Empresas)
 *
 * Requiere stack local de Supabase corriendo (`supabase start`) con la migración
 * `20261210160000_phase1_company_security_and_rpc_hardening.sql` aplicada.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  ensureLiveSupabase,
  getAdminClient,
  createAnonClient,
  createTestCompanyUser,
  createTestCandidateUser,
  createAuthenticatedClient,
  cleanupTestUsers,
  generateTestEmail,
} from "./helpers/test-client";

const createdUserIds: string[] = [];

describe("INTEGRACIÓN REAL FASE 1 — RLS, Retención, Sucursales y RPC Nómina", () => {
  let ownerA: { id: string; email: string; companyName: string };
  let viewerA: { id: string; email: string; fullName: string };
  let externalCand: { id: string; email: string; fullName: string };
  let employeeIdA: string;
  let branchIdA: string;

  beforeAll(async () => {
    await ensureLiveSupabase();
    const admin = getAdminClient();

    ownerA = await createTestCompanyUser({
      email: generateTestEmail("phase1-owner-a"),
      companyName: "Empresa Fase 1 A",
    });
    viewerA = await createTestCandidateUser({
      email: generateTestEmail("phase1-viewer-a"),
      fullName: "Viewer Fase 1",
    });
    externalCand = await createTestCandidateUser({
      email: generateTestEmail("phase1-ext-cand"),
      fullName: "Empleado Externo Fase 1",
    });
    createdUserIds.push(ownerA.id, viewerA.id, externalCand.id);

    const { error: memErr } = await admin.from("company_members").insert({
      company_id: ownerA.id,
      user_id: viewerA.id,
      role: "viewer",
    });
    expect(memErr).toBeNull();

    const { data: emp, error: empErr } = await admin
      .from("company_employees")
      .insert({
        company_id: ownerA.id,
        employee_id: externalCand.id,
        full_name: "Colaborador Prueba Fase 1",
        email: externalCand.email,
        job_title: "Operador",
        status: "active",
      })
      .select("id")
      .single();
    expect(empErr).toBeNull();
    employeeIdA = emp!.id;

    const { data: branch, error: branchErr } = await admin
      .from("company_branches")
      .insert({
        company_id: ownerA.id,
        name: "Sucursal Matriz Fase 1",
        address: "Cancún Centro",
        lat: 21.1619,
        lng: -86.8515,
        is_headquarters: true,
      })
      .select("id")
      .single();
    expect(branchErr).toBeNull();
    branchIdA = branch!.id;
  }, 30000);

  afterAll(async () => {
    await cleanupTestUsers(createdUserIds);
  }, 30000);

  it("#4 Retención laboral: owner legacy (company_id = auth.uid()) NO puede hacer DELETE físico en company_employees", async () => {
    const { client: ownerClient } = await createAuthenticatedClient(ownerA.email);
    await ownerClient.from("company_employees").delete().eq("id", employeeIdA);

    const admin = getAdminClient();
    const { data: stillExists } = await admin
      .from("company_employees")
      .select("id")
      .eq("id", employeeIdA)
      .maybeSingle();

    expect(stillExists?.id).toBe(employeeIdA);
  });

  it("#N1 RLS vacancies: viewer y candidato externo NO pueden insertar vacantes poniendo recruiter_id = auth.uid()", async () => {
    const { client: viewerClient } = await createAuthenticatedClient(viewerA.email);
    const { error: viewerErr } = await viewerClient.from("vacancies").insert({
      company_id: ownerA.id,
      recruiter_id: viewerA.id,
      title: "Vacante No Autorizada Viewer",
      description: "Intento de bypass RLS",
      location: "Cancún",
      is_active: true,
    });
    expect(viewerErr).not.toBeNull();

    const { client: extClient } = await createAuthenticatedClient(externalCand.email);
    const { error: extErr } = await extClient.from("vacancies").insert({
      company_id: ownerA.id,
      recruiter_id: externalCand.id,
      title: "Vacante No Autorizada Externo",
      description: "Intento de bypass RLS",
      location: "Cancún",
      is_active: true,
    });
    expect(extErr).not.toBeNull();
  });

  it("#N2 RLS notifications: viewer NO puede insertar notificaciones para empleados de la empresa", async () => {
    const { client: viewerClient } = await createAuthenticatedClient(viewerA.email);
    const { error } = await viewerClient.from("notifications").insert({
      user_id: externalCand.id,
      title: "Notificación no autorizada",
      description: "Intento desde rol viewer",
      type: "vacancy_invitation",
    });
    expect(error).not.toBeNull();
  });

  it("#19 RLS company_branches: anon bloqueado; empleado activo vinculado sí lee sucursal para check-in QR", async () => {
    const anonClient = createAnonClient();
    const { data: anonRows, error: anonErr } = await anonClient
      .from("company_branches")
      .select("id, lat, lng")
      .eq("id", branchIdA);
    expect(Boolean(anonErr) || (anonRows?.length ?? 0) === 0).toBe(true);

    const { client: empClient } = await createAuthenticatedClient(externalCand.email);
    const { data: empRows, error: empErr } = await empClient
      .from("company_branches")
      .select("id, lat, lng")
      .eq("id", branchIdA);
    expect(empErr).toBeNull();
    expect(empRows?.length).toBe(1);
  });

  it("#5 RPC disperse_company_payroll_atomic: persiste other_recurring_deductions y resetea a 0 al re-dispersar", async () => {
    const { client: ownerClient } = await createAuthenticatedClient(ownerA.email);

    const basePayload = {
      p_company_id: ownerA.id,
      p_period_name: "1ra Qna Dic 2026 Fase1",
      p_period_type: "quincenal",
      p_start_date: "2026-12-01",
      p_end_date: "2026-12-15",
      p_payout_date: "2026-12-15",
      p_total_gross: 10000,
      p_total_overtime: 0,
      p_total_bonuses: 0,
      p_total_deductions: 1500,
      p_total_net: 8500,
      p_fiscal_parameters_version: null,
    };

    const { data: payrollId, error: firstErr } = await ownerClient.rpc(
      "disperse_company_payroll_atomic",
      {
        ...basePayload,
        p_items: [
          {
            employee_id: employeeIdA,
            employee_name: "Colaborador Prueba Fase 1",
            base_salary_period: 10000,
            days_worked: 15,
            total_perceptions: 10000,
            total_deductions: 1500,
            other_recurring_deductions: 500,
            net_pay: 8500,
          },
        ],
      }
    );
    expect(firstErr).toBeNull();
    expect(payrollId).toBeTruthy();

    const admin = getAdminClient();
    const { data: itemAfterFirst } = await admin
      .from("company_payroll_items")
      .select("other_recurring_deductions")
      .eq("payroll_id", payrollId!)
      .eq("employee_id", employeeIdA)
      .single();
    expect(Number(itemAfterFirst?.other_recurring_deductions)).toBe(500);

    const { error: secondErr } = await ownerClient.rpc("disperse_company_payroll_atomic", {
      ...basePayload,
      p_total_deductions: 1000,
      p_total_net: 9000,
      p_items: [
        {
          employee_id: employeeIdA,
          employee_name: "Colaborador Prueba Fase 1",
          base_salary_period: 10000,
          days_worked: 15,
          total_perceptions: 10000,
          total_deductions: 1000,
          other_recurring_deductions: 0,
          net_pay: 9000,
        },
      ],
    });
    expect(secondErr).toBeNull();

    const { data: itemAfterSecond } = await admin
      .from("company_payroll_items")
      .select("other_recurring_deductions")
      .eq("payroll_id", payrollId!)
      .eq("employee_id", employeeIdA)
      .single();
    expect(Number(itemAfterSecond?.other_recurring_deductions)).toBe(0);
  });
});
