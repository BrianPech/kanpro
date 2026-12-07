import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { companyTenantService } from "@/modules/company/services/company-tenant.service";
import { CompanyPayrollService } from "@/modules/company/services/company-payroll";
import { resolvePacProviderForCompany } from "@/modules/company/services/pac-provider.factory";
import { PayrollStampingJobService } from "@/modules/company/services/payroll-stamping-job.service";

const uuidParamSchema = z.string().uuid();

const postBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    batchSize: z.number().int().min(1).max(50).optional(),
  }),
  z.object({
    action: z.literal("next_chunk"),
    jobId: z.string().uuid("Identificador de job inválido"),
  }),
  z.object({
    action: z.literal("cancel"),
    jobId: z.string().uuid("Identificador de job inválido"),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ payrollId: string }> }
) {
  const { payrollId } = await context.params;
  if (!uuidParamSchema.safeParse(payrollId).success) {
    return NextResponse.json({ error: "Identificador de nómina inválido." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const jobService = new PayrollStampingJobService(supabase);
    const job = await jobService.getLatestJob(companyId, payrollId);
    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "No se pudo consultar el estado del timbrado." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ payrollId: string }> }
) {
  const { payrollId } = await context.params;
  if (!uuidParamSchema.safeParse(payrollId).success) {
    return NextResponse.json({ error: "Identificador de nómina inválido." }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const parsed = postBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Parámetros inválidos." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  let companyId: string;
  try {
    const scope = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    companyId = scope.companyId;
  } catch {
    return NextResponse.json({ error: "Sin acceso a la empresa." }, { status: 403 });
  }

  const jobService = new PayrollStampingJobService(supabase);

  try {
    if (parsed.data.action === "start") {
      const job = await jobService.startOrResumeJob({
        companyId,
        payrollId,
        userId: user.id,
        batchSize: parsed.data.batchSize,
      });
      return NextResponse.json({ job });
    }

    if (parsed.data.action === "cancel") {
      const job = await jobService.cancelJob(companyId, parsed.data.jobId);
      return NextResponse.json({ job });
    }

    const pacProvider = await resolvePacProviderForCompany(companyId);
    const payrollService = new CompanyPayrollService(supabase, undefined, undefined, pacProvider);
    const job = await jobService.processNextChunk({
      companyId,
      jobId: parsed.data.jobId,
      payrollService,
    });
    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error procesando el lote de timbrado masivo.",
      },
      { status: 500 }
    );
  }
}
