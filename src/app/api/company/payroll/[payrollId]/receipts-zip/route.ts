import { NextResponse } from "next/server";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "@/modules/company/actions/_shared/action-guard";
import { payrollReceiptsZipParamSchema } from "@/modules/company/schemas/payroll.schema";
import {
  PayrollDeliveryAccountingService,
  PayrollReceiptsZipError,
} from "@/modules/company/services/payroll-delivery-accounting.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ payrollId: string }> }
) {
  const { payrollId } = await context.params;
  const parsed = payrollReceiptsZipParamSchema.safeParse({ payrollId });
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Identificador de nómina inválido.",
      },
      { status: 400 }
    );
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "GET /api/company/payroll/[payrollId]/receipts-zip",
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const service = new PayrollDeliveryAccountingService(guard.supabase);
    const { zipBytes, fileName } = await service.buildPeriodReceiptsZip(
      guard.companyId,
      parsed.data.payrollId
    );

    return new NextResponse(Buffer.from(zipBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Length": String(zipBytes.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    if (error instanceof PayrollReceiptsZipError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        error: sanitizeActionError(
          error,
          "No se pudo generar el archivo ZIP de recibos CFDI.",
          {
            action: "GET /api/company/payroll/[payrollId]/receipts-zip",
            correlationId: guard.correlationId,
          }
        ),
      },
      { status: 500 }
    );
  }
}
