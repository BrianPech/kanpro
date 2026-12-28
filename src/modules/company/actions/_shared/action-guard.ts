import crypto from "crypto";
import { cookies } from "next/headers";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/supabase";
import {
  ACTIVE_COMPANY_COOKIE,
  type CompanyMemberRole,
} from "../../schemas/tenant.schema";
import { companyTenantService } from "../../services/company-tenant.service";

export const COMPANY_ADMIN_ROLES = ["owner", "admin"] as const;
export const COMPANY_AREA_LEADER_ROLES = ["owner", "admin", "area_leader"] as const;
export const COMPANY_ATS_ROLES = ["owner", "admin", "recruiter"] as const;
export const COMPANY_ALL_ROLES = ["owner", "admin", "recruiter", "area_leader", "viewer"] as const;

export type CompanyActionGuardResult =
  | {
      ok: true;
      supabase: SupabaseClient<Database>;
      user: User;
      companyId: string;
      role: CompanyMemberRole;
      correlationId: string;
    }
  | {
      ok: false;
      error: string;
      status: 401 | 403;
      correlationId: string;
    };

export interface RequireCompanyActionScopeOptions {
  action?: string;
  unauthenticatedMessage?: string;
  forbiddenMessage?: string;
  cookieCompanyId?: string;
}

const RAW_INTERNAL_ERROR_PATTERNS = [
  /violates (row-level security|foreign key|unique|check|not-null)/i,
  /relation "[^"]+" does not exist/i,
  /column "[^"]+" (of relation|does not exist)/i,
  /syntax error at or near/i,
  /permission denied for/i,
  /duplicate key value/i,
  /\bPGRST\d+\b/i,
  /invalid input syntax for type/i,
  /\bECONNREFUSED\b|\bETIMEDOUT\b/i,
];

export function createCorrelationId(): string {
  return crypto.randomUUID().slice(0, 8);
}

/**
 * Lee la cookie de empresa activa en la frontera HTTP (Handler / Server Component).
 * Retorna `undefined` fuera de un contexto de petición Next.js (p.ej. tests unitarios).
 */
export async function readActiveCompanyCookie(): Promise<string | undefined> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(ACTIVE_COMPANY_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

/**
 * Valida autenticación, membresía de empresa activa y rol permitido.
 * Rechaza cookies manipuladas en lugar de degradar silenciosamente a otra empresa.
 */
export async function requireCompanyActionScope(
  allowedRoles: readonly CompanyMemberRole[] = COMPANY_ADMIN_ROLES,
  options: RequireCompanyActionScopeOptions = {}
): Promise<CompanyActionGuardResult> {
  const correlationId = createCorrelationId();
  const action = options.action ?? "company_action";

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        ok: false,
        status: 401,
        error:
          options.unauthenticatedMessage ??
          "No autorizado. Inicie sesión para continuar.",
        correlationId,
      };
    }

    const effectiveCookieCompanyId =
      options.cookieCompanyId !== undefined
        ? options.cookieCompanyId
        : await readActiveCompanyCookie();

    const scope = await companyTenantService.resolveAuthorizedCompanyScope(
      user.id,
      supabase,
      allowedRoles,
      effectiveCookieCompanyId
    );

    if (!scope) {
      console.warn("[company-rbac-denied]", {
        correlationId,
        action,
        allowedRoles,
        reason: "unauthorized_scope_or_role",
      });

      return {
        ok: false,
        status: 403,
        error:
          options.forbiddenMessage ??
          "No tienes permisos suficientes para realizar esta operación en la empresa activa.",
        correlationId,
      };
    }

    return {
      ok: true,
      supabase,
      user,
      companyId: scope.companyId,
      role: scope.role,
      correlationId,
    };
  } catch (error: unknown) {
    console.error("[company-rbac-error]", {
      correlationId,
      action,
      message: error instanceof Error ? error.message : String(error),
    });

    return {
      ok: false,
      status: 403,
      error:
        options.forbiddenMessage ??
        "No se pudo validar el acceso a la empresa activa.",
      correlationId,
    };
  }
}

/**
 * Sanitiza errores internos (PostgreSQL/PostgREST/red) antes de devolverlos al cliente,
 * conservando trazabilidad en logs de servidor con correlationId.
 */
export function sanitizeActionError(
  error: unknown,
  fallbackMessage: string,
  context: { action: string; correlationId?: string }
): string {
  const correlationId = context.correlationId ?? createCorrelationId();
  const rawMessage = error instanceof Error ? error.message : String(error ?? "");

  console.error("[company-action-error]", {
    correlationId,
    action: context.action,
    message: rawMessage,
  });

  if (
    error instanceof Error &&
    rawMessage.trim().length > 0 &&
    !RAW_INTERNAL_ERROR_PATTERNS.some((pattern) => pattern.test(rawMessage))
  ) {
    return rawMessage;
  }

  return fallbackMessage;
}
