import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import type {
  CompanyPayrollService,
  StampPayrollPeriodError,
} from "./company-payroll";

export type StampingJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "completed_with_errors"
  | "failed"
  | "cancelled";

export interface PayrollStampingJobSnapshot {
  id: string;
  payrollId: string;
  status: StampingJobStatus;
  batchSize: number;
  cursorIndex: number;
  totalItems: number;
  processedItems: number;
  stampedCount: number;
  pendingCount: number;
  failedCount: number;
  skippedCount: number;
  progressPercent: number;
  hasMore: boolean;
  errors: StampPayrollPeriodError[];
  lastError: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

type StampingJobRow = Database["public"]["Tables"]["payroll_stamping_jobs"]["Row"];

function parseItemIds(raw: Json): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string" && v.length > 0);
}

function parseErrors(raw: Json): StampPayrollPeriodError[] {
  if (!Array.isArray(raw)) return [];
  const list: StampPayrollPeriodError[] = [];
  for (const v of raw) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      list.push({
        itemId: String(v.itemId ?? ""),
        employeeName: String(v.employeeName ?? ""),
        code: v.code ? String(v.code) : "PAC_ERROR",
        message: String(v.message ?? ""),
      });
    }
  }
  return list;
}

function mapJobToSnapshot(row: StampingJobRow): PayrollStampingJobSnapshot {
  const total = Math.max(0, row.total_items);
  const processed = Math.max(0, Math.min(total, row.processed_items));
  const status = row.status as StampingJobStatus;
  const isTerminal =
    status === "completed" ||
    status === "completed_with_errors" ||
    status === "failed" ||
    status === "cancelled";

  return {
    id: row.id,
    payrollId: row.payroll_id,
    status,
    batchSize: row.batch_size,
    cursorIndex: row.cursor_index,
    totalItems: total,
    processedItems: processed,
    stampedCount: row.stamped_count,
    pendingCount: row.pending_count,
    failedCount: row.failed_count,
    skippedCount: row.skipped_count,
    progressPercent: total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 100,
    hasMore: !isTerminal && row.cursor_index < total,
    errors: parseErrors(row.errors),
    lastError: row.last_error,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

/**
 * Orquestador de timbrado masivo CFDI 4.0 por lotes (chunks) respaldado por
 * `public.payroll_stamping_jobs`. Evita timeouts en entornos serverless y permite
 * progreso en vivo, cancelación segura y reanudación idempotente.
 */
export class PayrollStampingJobService {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async getLatestJob(
    companyId: string,
    payrollId: string
  ): Promise<PayrollStampingJobSnapshot | null> {
    const { data, error } = await this.supabase
      .from("payroll_stamping_jobs")
      .select("*")
      .eq("company_id", companyId)
      .eq("payroll_id", payrollId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return mapJobToSnapshot(data);
  }

  async startOrResumeJob(params: {
    companyId: string;
    payrollId: string;
    userId: string;
    batchSize?: number;
  }): Promise<PayrollStampingJobSnapshot> {
    const { companyId, payrollId, userId } = params;
    const batchSize = Math.max(1, Math.min(50, Math.trunc(params.batchSize ?? 10)));

    // 1. Si ya existe un job activo (queued/running) para esta nómina, reanudarlo
    const { data: activeJob } = await this.supabase
      .from("payroll_stamping_jobs")
      .select("*")
      .eq("company_id", companyId)
      .eq("payroll_id", payrollId)
      .in("status", ["queued", "running"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (activeJob) {
      return mapJobToSnapshot(activeJob);
    }

    // 2. Obtener recibos pendientes/con error de este periodo
    const { data: items, error: itemsErr } = await this.supabase
      .from("company_payroll_items")
      .select("id, cfdi_status")
      .eq("company_id", companyId)
      .eq("payroll_id", payrollId)
      .order("created_at", { ascending: true });

    if (itemsErr) {
      throw new Error(`No se pudieron cargar los recibos de la nómina: ${itemsErr.message}`);
    }

    const allItems = items ?? [];
    if (allItems.length === 0) {
      throw new Error("No hay recibos de colaboradores para timbrar en este periodo.");
    }

    const pendingIds = allItems
      .filter((it) => it.cfdi_status !== "timbrado" && it.cfdi_status !== "procesando")
      .map((it) => it.id);
    const alreadyStamped = allItems.length - pendingIds.length;
    const nowIso = new Date().toISOString();

    if (pendingIds.length === 0) {
      // Todo el periodo ya está timbrado/en proceso
      const { data: doneRow, error: insertErr } = await this.supabase
        .from("payroll_stamping_jobs")
        .insert({
          company_id: companyId,
          payroll_id: payrollId,
          created_by: userId,
          status: "completed",
          batch_size: batchSize,
          item_ids: [],
          cursor_index: 0,
          total_items: 0,
          processed_items: 0,
          skipped_count: alreadyStamped,
          started_at: nowIso,
          completed_at: nowIso,
        })
        .select("*")
        .single();

      if (insertErr || !doneRow) {
        throw new Error(`No se pudo registrar el estado del job: ${insertErr?.message ?? "error"}`);
      }
      return mapJobToSnapshot(doneRow);
    }

    const { data: jobRow, error: createErr } = await this.supabase
      .from("payroll_stamping_jobs")
      .insert({
        company_id: companyId,
        payroll_id: payrollId,
        created_by: userId,
        status: "running",
        batch_size: batchSize,
        item_ids: pendingIds as unknown as NonNullable<Json>,
        cursor_index: 0,
        total_items: pendingIds.length,
        processed_items: 0,
        skipped_count: alreadyStamped,
        started_at: nowIso,
      })
      .select("*")
      .single();

    if (createErr || !jobRow) {
      throw new Error(`No se pudo iniciar el job de timbrado: ${createErr?.message ?? "error"}`);
    }

    return mapJobToSnapshot(jobRow);
  }

  async processNextChunk(params: {
    companyId: string;
    jobId: string;
    payrollService: CompanyPayrollService;
  }): Promise<PayrollStampingJobSnapshot> {
    const { companyId, jobId, payrollService } = params;

    const { data: job, error: jobErr } = await this.supabase
      .from("payroll_stamping_jobs")
      .select("*")
      .eq("id", jobId)
      .eq("company_id", companyId)
      .single();

    if (jobErr || !job) {
      throw new Error("Job de timbrado no encontrado.");
    }

    if (
      job.status === "completed" ||
      job.status === "completed_with_errors" ||
      job.status === "cancelled" ||
      job.status === "failed"
    ) {
      return mapJobToSnapshot(job);
    }

    const allTargetIds = parseItemIds(job.item_ids);
    const chunkIds = allTargetIds.slice(job.cursor_index, job.cursor_index + job.batch_size);
    const nowIso = new Date().toISOString();

    if (chunkIds.length === 0) {
      return this.finalizeJob(companyId, job, nowIso);
    }

    const chunkResult = await payrollService.stampPayrollPeriod(
      companyId,
      { payrollId: job.payroll_id },
      { itemIds: chunkIds, skipPayrollPromotion: true }
    );

    const existingErrors = parseErrors(job.errors);
    const mergedErrors = [...existingErrors, ...chunkResult.errors].slice(0, 50);
    const nextCursor = Math.min(allTargetIds.length, job.cursor_index + chunkIds.length);
    const nextProcessed = Math.min(job.total_items, job.processed_items + chunkIds.length);
    const nextStamped = job.stamped_count + chunkResult.stampedCount;
    const nextPending = job.pending_count + chunkResult.pendingCount;
    const nextFailed = job.failed_count + chunkResult.failedCount;
    const nextSkipped = job.skipped_count + chunkResult.skippedCount;
    const lastError =
      chunkResult.errors.length > 0
        ? `${chunkResult.errors[0].employeeName}: ${chunkResult.errors[0].message}`
        : job.last_error;

    const isFinished = nextCursor >= allTargetIds.length;
    const nextStatus: StampingJobStatus = isFinished
      ? nextFailed > 0
        ? "completed_with_errors"
        : "completed"
      : "running";

    const { data: updatedJob, error: updateErr } = await this.supabase
      .from("payroll_stamping_jobs")
      .update({
        status: nextStatus,
        cursor_index: nextCursor,
        processed_items: nextProcessed,
        stamped_count: nextStamped,
        pending_count: nextPending,
        failed_count: nextFailed,
        skipped_count: nextSkipped,
        errors: mergedErrors as unknown as NonNullable<Json>,
        last_error: lastError,
        completed_at: isFinished ? nowIso : null,
        updated_at: nowIso,
      })
      .eq("id", job.id)
      .eq("company_id", companyId)
      .select("*")
      .single();

    if (updateErr || !updatedJob) {
      throw new Error(`No se pudo actualizar el progreso del job: ${updateErr?.message ?? "error"}`);
    }

    if (isFinished && nextFailed === 0 && nextPending === 0) {
      await this.promotePayrollIfFullyStamped(companyId, job.payroll_id, nowIso);
    }

    return mapJobToSnapshot(updatedJob);
  }

  async cancelJob(companyId: string, jobId: string): Promise<PayrollStampingJobSnapshot> {
    const nowIso = new Date().toISOString();
    const { data, error } = await this.supabase
      .from("payroll_stamping_jobs")
      .update({
        status: "cancelled",
        completed_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", jobId)
      .eq("company_id", companyId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`No se pudo cancelar el job de timbrado: ${error?.message ?? "error"}`);
    }
    return mapJobToSnapshot(data);
  }

  private async finalizeJob(
    companyId: string,
    job: StampingJobRow,
    nowIso: string
  ): Promise<PayrollStampingJobSnapshot> {
    const finalStatus: StampingJobStatus =
      job.failed_count > 0 ? "completed_with_errors" : "completed";
    const { data, error } = await this.supabase
      .from("payroll_stamping_jobs")
      .update({
        status: finalStatus,
        completed_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", job.id)
      .eq("company_id", companyId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`No se pudo cerrar el job de timbrado: ${error?.message ?? "error"}`);
    }

    if (job.failed_count === 0 && job.pending_count === 0) {
      await this.promotePayrollIfFullyStamped(companyId, job.payroll_id, nowIso);
    }

    return mapJobToSnapshot(data);
  }

  private async promotePayrollIfFullyStamped(
    companyId: string,
    payrollId: string,
    nowIso: string
  ): Promise<void> {
    const { data: remaining } = await this.supabase
      .from("company_payroll_items")
      .select("id")
      .eq("company_id", companyId)
      .eq("payroll_id", payrollId)
      .neq("cfdi_status", "timbrado")
      .limit(1);

    if (!remaining || remaining.length === 0) {
      await this.supabase
        .from("company_payrolls")
        .update({
          status: "timbrada",
          timbrada_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", payrollId)
        .eq("company_id", companyId);
    }
  }
}
