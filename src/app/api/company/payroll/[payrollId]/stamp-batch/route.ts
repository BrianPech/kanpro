import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "@/modules/company/actions/_shared/action-guard";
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "GET /api/company/payroll/[payrollId]/stamp-batch",
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const jobService = new PayrollStampingJobService(guard.supabase);
    const job = await jobService.getLatestJob(guard.companyId, payrollId);
    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizeActionError(
          error,
          "No se pudo consultar el estado del timbrado.",
          { action: "GET stamp-batch", correlationId: guard.correlationId }
        ),
      },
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "POST /api/company/payroll/[payrollId]/stamp-batch",
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { supabase, user, companyId } = guard;
  const jobService = new PayrollStampingJobService(supabase);

  try {
    if (parsed.data.action === "start") {
      const job = await jobService.startOrResumeJob({
        companyId,
        payrollId,
        userId: user.id,
        batchSize: parsed.data.batchSize,
      });
      revalidatePath("/dashboard/company/payroll");
      return NextResponse.json({ job });
    }

    if (parsed.data.action === "cancel") {
      const job = await jobService.cancelJob(companyId, parsed.data.jobId);
      revalidatePath("/dashboard/company/payroll");
      return NextResponse.json({ job });
    }

    const pacProvider = await resolvePacProviderForCompany(companyId);
    const payrollService = new CompanyPayrollService(supabase, undefined, undefined, pacProvider);
    const job = await jobService.processNextChunk({
      companyId,
      jobId: parsed.data.jobId,
      payrollService,
    });
    revalidatePath("/dashboard/company/payroll");
    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizeActionError(
          error,
          "Error procesando el lote de timbrado masivo.",
          { action: "POST stamp-batch", correlationId: guard.correlationId }
        ),
      },
      { status: 500 }
    );
  }
}
