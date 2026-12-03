import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { FacturapiWebhookService } from "@/modules/company/services/facturapi-webhook.service";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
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
    const status = message === "Invalid signature" ? 401 : 400;
    return NextResponse.json({ ok: false, error: message }, { status });
  }

  try {
    const result = await service.processEvent(event);
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error procesando webhook.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
