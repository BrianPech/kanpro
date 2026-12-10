import crypto from "crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { FacturapiWebhookService } from "@/modules/company/services/facturapi-webhook.service";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const correlationId = crypto.randomUUID().slice(0, 8);
  const webhookSecret = process.env.FACTURAPI_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { ok: false, error: "Webhook de Facturapi no configurado en el servidor." },
      { status: 500 }
    );
  }

  const signature = request.headers.get("facturapi-signature");
  if (!signature) {
    return NextResponse.json(
      { ok: false, error: "Header Facturapi-Signature faltante." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  const service = new FacturapiWebhookService(createAdminClient());

  let event;
  try {
    event = await service.verifyAndParseEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Firma inválida.";
    console.warn("[facturapi-webhook] signature verification failed", {
      correlationId,
      reason: message,
    });
    const isSignatureFailure = /signature/i.test(message);
    return NextResponse.json(
      { ok: false, error: isSignatureFailure ? "Firma de webhook inválida." : "Payload de webhook inválido." },
      { status: isSignatureFailure ? 401 : 400 }
    );
  }

  try {
    const result = await service.processEvent(event);
    if (result.handled && !result.deduplicated) {
      try {
        revalidatePath("/dashboard/company/payroll");
      } catch {
        // Ignorar fuera del contexto HTTP de Next.js (p.ej. tests unitarios)
      }
    }
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("[facturapi-webhook] processing error", {
      correlationId,
      eventId: event.id,
      eventType: event.type,
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { ok: false, error: "Error interno procesando evento webhook.", correlationId },
      { status: 500 }
    );
  }
}
