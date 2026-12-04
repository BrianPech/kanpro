import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { companyTenantService } from "@/modules/company/services/company-tenant.service";
import { FacturapiDeliveryService } from "@/modules/company/services/facturapi-delivery.service";
import {
  buildZipArchive,
  sanitizeZipEntryName,
  type ZipEntryInput,
} from "@/modules/company/utils/zip-archive";

const uuidParamSchema = z.string().uuid();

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

  if (!user) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let companyId: string;
  try {
    const scope = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    companyId = scope.companyId;
  } catch {
    return NextResponse.json({ error: "Sin acceso a la empresa." }, { status: 403 });
  }

  const { data: payroll } = await supabase
    .from("company_payrolls")
    .select("id, period_name, end_date")
    .eq("id", payrollId)
    .eq("company_id", companyId)
    .maybeSingle();

  if (!payroll) {
    return NextResponse.json({ error: "Periodo de nómina no encontrado." }, { status: 404 });
  }

  const { data: items } = await supabase
    .from("company_payroll_items")
    .select("id, employee_name, cfdi_uuid, cfdi_xml, cfdi_status, facturapi_invoice_id")
    .eq("payroll_id", payrollId)
    .eq("company_id", companyId)
    .eq("cfdi_status", "timbrado")
    .order("employee_name", { ascending: true });

  const stampedItems = items ?? [];
  if (stampedItems.length === 0) {
    return NextResponse.json(
      { error: "No hay recibos timbrados disponibles para empaquetar en este periodo." },
      { status: 404 }
    );
  }

  const delivery = new FacturapiDeliveryService();
  const encoder = new TextEncoder();
  const entries: ZipEntryInput[] = [];
  const usedNames = new Set<string>();

  const makeUniqueName = (base: string, ext: string): string => {
    let candidate = `${base}.${ext}`;
    let counter = 2;
    while (usedNames.has(candidate)) {
      candidate = `${base}_${counter}.${ext}`;
      counter += 1;
    }
    usedNames.add(candidate);
    return candidate;
  };

  for (const item of stampedItems) {
    const uuidShort = (item.cfdi_uuid ?? item.id).slice(0, 8);
    const safeBase = sanitizeZipEntryName(`${item.employee_name}_${uuidShort}`) || uuidShort;

    if (item.facturapi_invoice_id) {
      try {
        const pdf = await delivery.fetchInvoiceBinary(companyId, item.facturapi_invoice_id, "pdf");
        entries.push({ name: makeUniqueName(safeBase, "pdf"), data: pdf.data });
      } catch {
        // Si Facturapi no devuelve PDF (p.ej. timbre mock), continuamos con el XML disponible
      }

      try {
        const xml = await delivery.fetchInvoiceBinary(companyId, item.facturapi_invoice_id, "xml");
        entries.push({ name: makeUniqueName(safeBase, "xml"), data: xml.data });
        continue;
      } catch {
        // Fallback al cfdi_xml almacenado en base de datos
      }
    }

    if (item.cfdi_xml) {
      entries.push({
        name: makeUniqueName(safeBase, "xml"),
        data: encoder.encode(item.cfdi_xml),
      });
    }
  }

  if (entries.length === 0) {
    return NextResponse.json(
      { error: "No se pudieron obtener archivos PDF o XML para los recibos timbrados." },
      { status: 502 }
    );
  }

  const zipBytes = buildZipArchive(entries);
  const safePeriod = sanitizeZipEntryName(payroll.period_name || payroll.end_date || payrollId);
  const fileName = `Recibos_CFDI_${safePeriod}.zip`;

  return new NextResponse(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Length": String(zipBytes.length),
      "Cache-Control": "no-store",
    },
  });
}
