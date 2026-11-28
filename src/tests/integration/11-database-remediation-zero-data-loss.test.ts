import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  ensureLiveSupabase,
  getAdminClient,
  createAuthenticatedClient,
  createTestCompanyUser,
  createTestCandidateUser,
  cleanupTestUsers,
  generateTestEmail,
} from "./helpers/test-client";
import { companyTenantService } from "@/modules/company/services/company-tenant.service";
import { CompanySettingsService } from "@/modules/company/services/company-settings";
import { CompanyEmployeeService } from "@/modules/company/services/company-service";
import { CompanyDocumentAccessService } from "@/modules/company/services/company-document-access";
import { CandidateApplicationsService } from "@/modules/candidate/services/candidate-applications";

describe("[REAL INTEGRATION] 11 - Remediación Integral BD (Fases 1-4: RLS, ACID, BCNF y Cero Pérdida)", () => {
  const admin = getAdminClient() as unknown as SupabaseClient<Database>;
  const createdUserIds: string[] = [];
  const createdExtraCompanyIds: string[] = [];
  const uploadedStoragePaths: string[] = [];

  let ownerUser: { id: string; email: string; companyName: string };
  let ownerClient: SupabaseClient<Database>;
  let secondaryCompanyId: string;

  let recruiterTempUserId: string;

  let candidateA: { id: string; email: string; fullName: string };
  let candidateAClient: SupabaseClient<Database>;

  let candidateB: { id: string; email: string; fullName: string };
  let candidateBClient: SupabaseClient<Database>;

  beforeAll(async () => {
    await ensureLiveSupabase();

    ownerUser = await createTestCompanyUser({
      email: generateTestEmail("rem-owner"),
      companyName: "Grupo Peninsular Matriz",
    });
    createdUserIds.push(ownerUser.id);
    const ownerAuth = await createAuthenticatedClient(ownerUser.email);
    ownerClient = ownerAuth.client as unknown as SupabaseClient<Database>;

    const secondCompany = await companyTenantService.createCompany(
      ownerUser.id,
      {
        company_name: "Operadora Hotelera Secundaria",
        industry: "Hotelería",
        location: "Mérida, Yucatán",
        rfc: "OHS260101ABC",
      },
      ownerClient
    );
    secondaryCompanyId = secondCompany.companyId;
    createdExtraCompanyIds.push(secondaryCompanyId);

    candidateA = await createTestCandidateUser({
      email: generateTestEmail("rem-cand-a"),
      fullName: "Candidata Postulante A",
    });
    createdUserIds.push(candidateA.id);
    const candAAuth = await createAuthenticatedClient(candidateA.email);
    candidateAClient = candAAuth.client as unknown as SupabaseClient<Database>;

    candidateB = await createTestCandidateUser({
      email: generateTestEmail("rem-cand-b"),
      fullName: "Candidato Postulante B",
    });
    createdUserIds.push(candidateB.id);
    const candBAuth = await createAuthenticatedClient(candidateB.email);
    candidateBClient = candBAuth.client as unknown as SupabaseClient<Database>;
  }, 30000);

  afterAll(async () => {
    if (uploadedStoragePaths.length > 0) {
      await admin.storage.from("profile_documents").remove(uploadedStoragePaths);
    }
    for (const cid of createdExtraCompanyIds) {
      await admin.from("company_profiles").delete().eq("id", cid);
    }
    await cleanupTestUsers(createdUserIds);
  }, 30000);

  it("Fase 1: Bloquea auto-escalación de plan, créditos y aprobación en company_profiles, pero permite solicitud 'pending' y downgrade RPC", async () => {
    // 1. Intento malicioso de auto-asignarse plan enterprise o créditos
    const { error: planHackErr } = await ownerClient
      .from("company_profiles")
      .update({ subscription_plan: "enterprise", credits_available: 5000 })
      .eq("id", secondaryCompanyId);
    expect(planHackErr).not.toBeNull();

    // 2. Intento malicioso de auto-aprobarse verificación oficial
    const { error: verifyHackErr } = await ownerClient
      .from("company_profiles")
      .update({ verification_status: "approved" })
      .eq("id", secondaryCompanyId);
    expect(verifyHackErr).not.toBeNull();

    // 3. Envío legítimo a revisión ('pending') funciona
    const { error: submitOkErr } = await ownerClient
      .from("company_profiles")
      .update({ verification_status: "pending" })
      .eq("id", secondaryCompanyId);
    expect(submitOkErr).toBeNull();

    // 4. Si una empresa tenía plan pro (asignado por webhook/admin), puede bajar a basic vía RPC seguro
    await admin
      .from("company_profiles")
      .update({ subscription_plan: "pro", featured_vacancies_allowance: 3 })
      .eq("id", secondaryCompanyId);

    const downgradeRes = await CompanySettingsService.updateSubscriptionPlan(
      ownerClient,
      secondaryCompanyId,
      "basic"
    );
    expect(downgradeRes.success).toBe(true);

    const { data: afterDowngrade } = await admin
      .from("company_profiles")
      .select("subscription_plan, featured_vacancies_allowance")
      .eq("id", secondaryCompanyId)
      .single();
    expect(afterDowngrade?.subscription_plan).toBe("basic");
    expect(afterDowngrade?.featured_vacancies_allowance).toBe(0);
  });

  it("Fase 1: Cierra lectura directa entre candidatos en candidate_profiles y bloquea auto-autorización de horas extra en company_attendance", async () => {
    await candidateAClient
      .from("candidate_profiles")
      .update({
        headline: "Especialista Privada",
        social_links: { linkedin: "https://linkedin.com/in/privada-a" },
      })
      .eq("id", candidateA.id);

    // Candidato B no puede leer directamente la fila privada de candidate_profiles de Candidato A
    const { data: leakedRows } = await candidateBClient
      .from("candidate_profiles")
      .select("id, social_links")
      .eq("id", candidateA.id);
    expect(leakedRows).toEqual([]);

    // Crear empleado activo para candidateA en secondaryCompanyId y probar guardia de asistencia
    const { data: empRow, error: empErr } = await admin
      .from("company_employees")
      .insert({
        company_id: secondaryCompanyId,
        employee_id: candidateA.id,
        full_name: candidateA.fullName,
        email: candidateA.email,
        job_title: "Recepcionista",
        department: "Recepción",
        status: "active",
      })
      .select("id")
      .single();
    expect(empErr).toBeNull();

    const { data: attRow, error: attInsertErr } = await candidateAClient
      .from("company_attendance")
      .insert({
        company_id: secondaryCompanyId,
        employee_id: empRow!.id,
        work_date: "2026-11-28",
        check_in_time: "08:02",
        check_in_method: "qr",
        status: "presente",
      })
      .select("id")
      .single();
    expect(attInsertErr).toBeNull();

    // Intento malicioso de auto-autorizarse 12 horas extra triples
    const { error: otHackErr } = await candidateAClient
      .from("company_attendance")
      .update({
        overtime_hours: 12,
        overtime_status: "autorizado",
        overtime_rate_type: "triple",
      })
      .eq("id", attRow!.id);
    expect(otHackErr).not.toBeNull();

    // Check-out legítimo funciona sin problema
    const { error: checkOutErr } = await candidateAClient
      .from("company_attendance")
      .update({ check_out_time: "17:01" })
      .eq("id", attRow!.id);
    expect(checkOutErr).toBeNull();
  });

  it("Fase 1 & 2 & 3: Empresa secundaria opera document_access_requests, Storage aísla INE no aprobado, y contratación atómica cierra cupo y registra eventos", async () => {
    // 1. Vacante con cupo = 1 en empresa secundaria (UUID != ownerUser.id)
    const { data: vacancy, error: vacErr } = await ownerClient
      .from("vacancies")
      .insert({
        company_id: secondaryCompanyId,
        recruiter_id: ownerUser.id,
        title: "Chef Pastelero Único Cupo",
        description: "Repostería fina",
        category: "Alimentos y Bebidas",
        employment_type: "Tiempo Completo",
        zone: "Centro Mérida",
        modality: "Presencial",
        location: "Mérida",
        positions_available: 1,
        status: "Activa",
        is_active: true,
      })
      .select("id")
      .single();
    expect(vacErr).toBeNull();

    // 2. Candidatos A y B se postulan (dispara notificación multi-tenant y evento inicial en application_stage_events)
    const applyB = await CandidateApplicationsService.applyToVacancy(
      candidateBClient,
      candidateB.id,
      vacancy!.id
    );
    expect(applyB.alreadyApplied).toBe(false);
    expect(applyB.applicationId).toBeTruthy();

    const applyA = await CandidateApplicationsService.applyToVacancy(
      candidateAClient,
      candidateA.id,
      vacancy!.id
    );
    expect(applyA.alreadyApplied).toBe(false);

    // Verificar notificación multi-tenant entregada al owner real y propagación de company_id en applications
    const { data: appBData } = await admin
      .from("applications")
      .select("company_id")
      .eq("id", applyB.applicationId!)
      .single();
    expect(appBData?.company_id).toBe(secondaryCompanyId);

    // 3. Subir CV e INE reales a Storage para candidateB
    const cvPath = `${candidateB.id}/cv_pastelero.pdf`;
    const inePath = `${candidateB.id}/ine_privada.pdf`;
    const dummyPdf = new Blob(["%PDF-1.4 dummy"], { type: "application/pdf" });

    const upCv = await candidateBClient.storage.from("profile_documents").upload(cvPath, dummyPdf, { upsert: true });
    const upIne = await candidateBClient.storage.from("profile_documents").upload(inePath, dummyPdf, { upsert: true });
    expect(upCv.error).toBeNull();
    expect(upIne.error).toBeNull();
    uploadedStoragePaths.push(cvPath, inePath);

    await admin.from("profile_documents").insert([
      { owner_id: candidateB.id, doc_type: "cv", file_name: "cv.pdf", file_url: cvPath, status: "approved" },
      { owner_id: candidateB.id, doc_type: "ine_passport", file_name: "ine.pdf", file_url: inePath, status: "approved" },
    ]);

    // Antes de solicitud aprobada: ownerClient de empresa secundaria SÍ puede firmar CV pero NO el INE privado
    const cvSigned = await ownerClient.storage.from("profile_documents").createSignedUrl(cvPath, 60);
    expect(cvSigned.error).toBeNull();
    expect(cvSigned.data?.signedUrl).toContain("token=");

    const ineBlocked = await ownerClient.storage.from("profile_documents").createSignedUrl(inePath, 60);
    expect(ineBlocked.data?.signedUrl ?? null).toBeNull();

    // 4. Solicitar acceso desde empresa secundaria usando alias ['ine'] (antes fallaba por FK a profiles y mismatch de enum)
    const reqRes = await CompanyDocumentAccessService.requestDocumentAccess(
      ownerClient,
      secondaryCompanyId,
      {
        applicationId: applyB.applicationId!,
        candidateId: candidateB.id,
        requestedDocuments: ["ine"],
      }
    );
    expect(reqRes.success).toBe(true);

    // Confirmar normalización automática 'ine' -> 'ine_passport' en PostgreSQL
    const { data: darRow } = await admin
      .from("document_access_requests")
      .select("requested_documents")
      .eq("id", reqRes.requestId!)
      .single();
    expect(darRow?.requested_documents).toEqual(["ine_passport"]);

    await CompanyDocumentAccessService.respondDocumentAccess(candidateBClient, candidateB.id, {
      requestId: reqRes.requestId!,
      status: "approved",
    });

    // Ahora ownerClient sí puede firmar el INE autorizado
    const ineAllowed = await ownerClient.storage.from("profile_documents").createSignedUrl(inePath, 60);
    expect(ineAllowed.error).toBeNull();
    expect(ineAllowed.data?.signedUrl).toContain("token=");

    // 5. Contratación atómica de candidateB llena la única plaza y cierra la vacante
    const hireB = await CompanyEmployeeService.hireCandidate(ownerClient, secondaryCompanyId, {
      applicationId: applyB.applicationId!,
      candidateId: candidateB.id,
      jobTitle: "Chef Pastelero",
      department: "Cocina Fría",
      templateType: "indeterminado",
      startDate: "2026-12-01",
      salary: 18000,
      paymentFrequency: "quincenal",
    });
    expect(hireB.employeeRecordId).toBeTruthy();

    const { data: closedVac } = await admin
      .from("vacancies")
      .select("status, is_active")
      .eq("id", vacancy!.id)
      .single();
    expect(closedVac?.status).toBe("Cerrada");
    expect(closedVac?.is_active).toBe(false);

    // Intentar contratar a candidateA cuando el cupo ya se agotó es rechazado atómicamente
    await expect(
      CompanyEmployeeService.hireCandidate(ownerClient, secondaryCompanyId, {
        applicationId: applyA.applicationId!,
        candidateId: candidateA.id,
        jobTitle: "Chef Pastelero",
        department: "Cocina Fría",
        templateType: "indeterminado",
        startDate: "2026-12-01",
        salary: 18000,
        paymentFrequency: "quincenal",
      })
    ).rejects.toThrow(/Cupo agotado/i);

    // Verificar registro de auditoría en application_stage_events
    const { data: stageEvents } = await ownerClient
      .from("application_stage_events")
      .select("previous_status, next_status")
      .eq("application_id", applyB.applicationId!)
      .order("created_at", { ascending: true });
    expect((stageEvents || []).map((e) => e.next_status)).toEqual(["Pendiente", "Contratado"]);
  });

  it("Fase 2 & 4: Garantiza Cero Pérdida de Datos (vacantes sobreviven baja de reclutador, bloqueo de DELETE empleado, y sync aditivo a company_branches y department_id)", async () => {
    // 1. Crear un reclutador temporal, publicar vacante y eliminar la cuenta del reclutador
    const tempRecruiter = await createTestCompanyUser({
      email: generateTestEmail("rem-temp-recruiter"),
      companyName: "Reclutador Temporal",
    });
    recruiterTempUserId = tempRecruiter.id;

    await admin.from("company_members").insert({
      company_id: secondaryCompanyId,
      user_id: recruiterTempUserId,
      role: "recruiter",
    });

    const { data: survivingVacancy, error: svErr } = await admin
      .from("vacancies")
      .insert({
        company_id: secondaryCompanyId,
        recruiter_id: recruiterTempUserId,
        title: "Vacante Protegida ante Baja de Reclutador",
        description: "No debe eliminarse en cascada",
        category: "Operaciones",
        employment_type: "Tiempo Completo",
        zone: "Centro Mérida",
        modality: "Presencial",
        location: "Mérida",
        status: "Activa",
        is_active: true,
      })
      .select("id")
      .single();
    expect(svErr).toBeNull();

    // Eliminar cuenta del reclutador
    await cleanupTestUsers([recruiterTempUserId]);

    // La vacante sobrevive intacta con recruiter_id = NULL (ON DELETE SET NULL)
    const { data: checkVacancy } = await admin
      .from("vacancies")
      .select("id, recruiter_id, title")
      .eq("id", survivingVacancy!.id)
      .maybeSingle();
    expect(checkVacancy).not.toBeNull();
    expect(checkVacancy?.recruiter_id).toBeNull();

    // 2. Confirmar que el cliente autenticado NO puede borrar físicamente empleados (política DELETE revocada)
    const { data: empsBefore } = await admin
      .from("company_employees")
      .select("id, department_id")
      .eq("company_id", secondaryCompanyId);
    expect((empsBefore || []).length).toBeGreaterThan(0);
    // Fase 4: department_id poblado automáticamente por trigger 3NF
    expect(empsBefore![0].department_id).toBeTruthy();

    await ownerClient
      .from("company_employees")
      .delete()
      .eq("id", empsBefore![0].id);

    const { data: stillExists } = await admin
      .from("company_employees")
      .select("id")
      .eq("id", empsBefore![0].id)
      .maybeSingle();
    expect(stillExists).not.toBeNull();

    // 3. Fase 4: Guardar sucursales en branch_addresses sincroniza automáticamente company_branches con radius_meters
    await CompanySettingsService.updateCompanyBranches(ownerClient, secondaryCompanyId, [
      {
        branchName: "Matriz Paseo de Montejo",
        address: "Paseo de Montejo #480, Mérida",
        latitude: 20.9851,
        longitude: -89.6186,
        radiusMeters: 220,
      },
    ]);

    const { data: syncedBranches } = await ownerClient
      .from("company_branches")
      .select("name, radius_meters, is_headquarters")
      .eq("company_id", secondaryCompanyId);
    expect(syncedBranches?.length).toBe(1);
    expect(syncedBranches?.[0].name).toBe("Matriz Paseo de Montejo");
    expect(syncedBranches?.[0].radius_meters).toBe(220);
    expect(syncedBranches?.[0].is_headquarters).toBe(true);
  });
});
