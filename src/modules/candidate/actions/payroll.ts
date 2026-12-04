"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  FacturapiDeliveryService,
  type FacturapiDownloadFormat,
} from "@/modules/company/services/facturapi-delivery.service";

const downloadReceiptSchema = z.object({
  itemId: z.string().min(1, "Identificador de recibo requerido."),
  format: z.enum(["pdf", "xml", "zip"]).default("pdf"),
});

const sendReceiptEmailSchema = z.object({
  itemId: z.string().min(1, "Identificador de recibo requerido."),
});

type ActionResult<T> = { success: true; data: T } | { success: false; error: string };

async function resolveOwnedPayrollItem(itemId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "No autorizado. Inicia sesión para continuar." };
  }

  const { data: myEmployees } = await supabase
    .from("company_employees")
    .select("id, email")
    .eq("employee_id", user.id);

  if (!myEmployees || myEmployees.length === 0) {
    return { ok: false as const, error: "No se encontró tu perfil laboral activo." };
  }

  const myEmpIds = myEmployees.map((e) => e.id);
  const { data: item } = await supabase
    .from("company_payroll_items")
    .select("id, company_id, employee_id, cfdi_status, cfdi_uuid, cfdi_xml, facturapi_invoice_id")
    .eq("id", itemId)
    .in("employee_id", myEmpIds)
    .maybeSingle();

  if (!item) {
    return { ok: false as const, error: "Recibo de nómina no encontrado o sin acceso." };
  }

  const empEmail = myEmployees.find((e) => e.id === item.employee_id)?.email || user.email || undefined;
  return { ok: true as const, item, empEmail };
}

export async function downloadMyPayrollReceiptAction(rawInput: {
  itemId: string;
  format?: FacturapiDownloadFormat;
}): Promise<ActionResult<{ url?: string; inlineXml?: string; filename: string }>> {
  const parsed = downloadReceiptSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Solicitud inválida." };
  }

  const owned = await resolveOwnedPayrollItem(parsed.data.itemId);
  if (!owned.ok) return { success: false, error: owned.error };

  const { item } = owned;
  const { format } = parsed.data;

  if (item.facturapi_invoice_id) {
    try {
      const delivery = new FacturapiDeliveryService();
      const result = await delivery.getOfficialDownloadUrl(
        item.company_id,
        item.facturapi_invoice_id,
        format
      );
      return { success: true, data: { url: result.url, filename: result.filename } };
    } catch (error) {
      if (format === "xml" && item.cfdi_xml) {
        return {
          success: true,
          data: {
            inlineXml: item.cfdi_xml,
            filename: `CFDI_Nomina_${(item.cfdi_uuid || item.id).slice(0, 8)}.xml`,
          },
        };
      }
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo obtener el archivo oficial en Facturapi.",
      };
    }
  }

  if (format === "xml" && item.cfdi_xml) {
    return {
      success: true,
      data: {
        inlineXml: item.cfdi_xml,
        filename: `CFDI_Nomina_${(item.cfdi_uuid || item.id).slice(0, 8)}.xml`,
      },
    };
  }

  return {
    success: false,
    error: "Este recibo aún no tiene PDF oficial timbrado en Facturapi.",
  };
}

export async function sendMyPayrollReceiptByEmailAction(rawInput: {
  itemId: string;
}): Promise<ActionResult<{ email: string }>> {
  const parsed = sendReceiptEmailSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Solicitud inválida." };
  }

  const owned = await resolveOwnedPayrollItem(parsed.data.itemId);
  if (!owned.ok) return { success: false, error: owned.error };

  if (!owned.item.facturapi_invoice_id) {
    return {
      success: false,
      error: "Este recibo aún no está timbrado en Facturapi para envío por correo.",
    };
  }
  if (!owned.empEmail) {
    return { success: false, error: "Tu cuenta no tiene un correo electrónico registrado." };
  }

  try {
    const delivery = new FacturapiDeliveryService();
    await delivery.sendInvoiceByEmail(
      owned.item.company_id,
      owned.item.facturapi_invoice_id,
      owned.empEmail
    );
    return { success: true, data: { email: owned.empEmail } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo enviar el recibo por correo.",
    };
  }
}
