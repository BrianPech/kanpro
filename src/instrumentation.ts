import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return;
  }

  try {
    const [{ createAdminClient }, { buildRequestErrorPayload, recordOpsErrorEvent }] =
      await Promise.all([
        import("@/lib/supabase/admin"),
        import("@/modules/ops/services/ops-errors.service"),
      ]);

    const payload = buildRequestErrorPayload(err, request, context);
    if (!payload) return;

    const adminClient = createAdminClient();
    await recordOpsErrorEvent(adminClient, payload);
  } catch (captureError) {
    console.error("[ops-instrumentation] failed to record error:", captureError);
  }
};
