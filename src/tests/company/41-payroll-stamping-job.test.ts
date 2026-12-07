import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { CompanyPayrollService } from "@/modules/company/services/company-payroll";
import { PayrollStampingJobService } from "@/modules/company/services/payroll-stamping-job.service";

interface JobRowMock {
  id: string;
  company_id: string;
  payroll_id: string;
  created_by: string | null;
  status: string;
  batch_size: number;
  item_ids: string[];
  cursor_index: number;
  total_items: number;
  processed_items: number;
  stamped_count: number;
  pending_count: number;
  failed_count: number;
  skipped_count: number;
  errors: unknown[];
  last_error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

function createInMemoryJobSupabase(payrollItems: Array<{ id: string; cfdi_status: string }>) {
  let storedJob: JobRowMock | null = null;
  let promotedStatus: string | null = null;

  const supabase = {
    from: vi.fn((table: string) => {
      if (table === "payroll_stamping_jobs") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                in: () => ({
                  order: () => ({
                    limit: () => ({
                      maybeSingle: async () => ({
                        data:
                          storedJob && ["queued", "running"].includes(storedJob.status)
                            ? storedJob
                            : null,
                        error: null,
                      }),
                    }),
                  }),
                }),
                single: async () => ({ data: storedJob, error: storedJob ? null : { message: "not found" } }),
              }),
            }),
          }),
          insert: (payload: Partial<JobRowMock>) => ({
            select: () => ({
              single: async () => {
                storedJob = {
                  id: "job-1",
                  company_id: payload.company_id ?? "comp-1",
                  payroll_id: payload.payroll_id ?? "pay-1",
                  created_by: payload.created_by ?? null,
                  status: payload.status ?? "running",
                  batch_size: payload.batch_size ?? 2,
                  item_ids: (payload.item_ids as string[]) ?? [],
                  cursor_index: payload.cursor_index ?? 0,
                  total_items: payload.total_items ?? 0,
                  processed_items: payload.processed_items ?? 0,
                  stamped_count: payload.stamped_count ?? 0,
                  pending_count: payload.pending_count ?? 0,
                  failed_count: payload.failed_count ?? 0,
                  skipped_count: payload.skipped_count ?? 0,
                  errors: (payload.errors as unknown[]) ?? [],
                  last_error: payload.last_error ?? null,
                  started_at: payload.started_at ?? null,
                  completed_at: payload.completed_at ?? null,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                };
                return { data: storedJob, error: null };
              },
            }),
          }),
          update: (patch: Partial<JobRowMock>) => ({
            eq: () => ({
              eq: () => ({
                select: () => ({
                  single: async () => {
                    storedJob = { ...(storedJob as JobRowMock), ...patch };
                    return { data: storedJob, error: null };
                  },
                }),
              }),
            }),
          }),
        };
      }

      if (table === "company_payroll_items") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: async () => ({ data: payrollItems, error: null }),
                neq: () => ({
                  limit: async () => ({
                    data: payrollItems.filter((i) => i.cfdi_status !== "timbrado").slice(0, 1),
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }

      if (table === "company_payrolls") {
        return {
          update: (patch: { status?: string }) => ({
            eq: () => ({
              eq: async () => {
                promotedStatus = patch.status ?? null;
                return { error: null };
              },
            }),
          }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    }),
  } as unknown as SupabaseClient<Database>;

  return {
    supabase,
    getPromotedStatus: () => promotedStatus,
    markAllStamped: () => {
      for (const it of payrollItems) it.cfdi_status = "timbrado";
    },
  };
}

describe("PayrollStampingJobService (timbrado masivo por lotes)", () => {
  it("omite recibos ya timbrados, procesa en chunks exactos y promueve la nómina al finalizar sin errores", async () => {
    const items = [
      { id: "i1", cfdi_status: "timbrado" },
      { id: "i2", cfdi_status: "pendiente" },
      { id: "i3", cfdi_status: "pendiente" },
      { id: "i4", cfdi_status: "error" },
    ];
    const env = createInMemoryJobSupabase(items);
    const service = new PayrollStampingJobService(env.supabase);

    const started = await service.startOrResumeJob({
      companyId: "comp-1",
      payrollId: "pay-1",
      userId: "user-1",
      batchSize: 2,
    });

    expect(started.totalItems).toBe(3); // i2, i3, i4 (i1 omitido)
    expect(started.skippedCount).toBe(1);
    expect(started.hasMore).toBe(true);

    const stampPayrollPeriod = vi.fn().mockImplementation(
      async (_companyId: string, _input: { payrollId: string }, opts?: { itemIds?: string[] }) => ({
        stampedCount: opts?.itemIds?.length ?? 0,
        pendingCount: 0,
        failedCount: 0,
        skippedCount: 0,
        payrollId: "pay-1",
        errors: [],
      })
    );
    const mockPayrollService = { stampPayrollPeriod } as unknown as CompanyPayrollService;

    const afterChunk1 = await service.processNextChunk({
      companyId: "comp-1",
      jobId: started.id,
      payrollService: mockPayrollService,
    });
    expect(stampPayrollPeriod).toHaveBeenCalledWith(
      "comp-1",
      { payrollId: "pay-1" },
      { itemIds: ["i2", "i3"], skipPayrollPromotion: true }
    );
    expect(afterChunk1.processedItems).toBe(2);
    expect(afterChunk1.progressPercent).toBe(67);
    expect(afterChunk1.hasMore).toBe(true);
    expect(env.getPromotedStatus()).toBeNull();

    env.markAllStamped();
    const afterChunk2 = await service.processNextChunk({
      companyId: "comp-1",
      jobId: started.id,
      payrollService: mockPayrollService,
    });
    expect(stampPayrollPeriod).toHaveBeenLastCalledWith(
      "comp-1",
      { payrollId: "pay-1" },
      { itemIds: ["i4"], skipPayrollPromotion: true }
    );
    expect(afterChunk2.status).toBe("completed");
    expect(afterChunk2.progressPercent).toBe(100);
    expect(afterChunk2.hasMore).toBe(false);
    expect(env.getPromotedStatus()).toBe("timbrada");
  });

  it("permite cancelar un job en progreso sin romper el estado", async () => {
    const env = createInMemoryJobSupabase([
      { id: "i1", cfdi_status: "pendiente" },
      { id: "i2", cfdi_status: "pendiente" },
    ]);
    const service = new PayrollStampingJobService(env.supabase);
    const started = await service.startOrResumeJob({
      companyId: "comp-1",
      payrollId: "pay-1",
      userId: "user-1",
      batchSize: 1,
    });

    const cancelled = await service.cancelJob("comp-1", started.id);
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.hasMore).toBe(false);
  });
});
