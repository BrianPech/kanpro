import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import Facturapi, { FacturapiError } from "facturapi";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { ProvisionFacturapiOrgInput } from "../schemas/pac-multi-rfc.schema";

export type CompanyPacConfigRow = Database["public"]["Tables"]["company_pac_configs"]["Row"];

export interface CompanyPacPublicConfig {
  companyId: string;
  provider: "sandbox" | "facturapi";
  environment: "test" | "live";
  facturapiOrganizationId: string | null;
  csdStatus: "pending" | "uploaded" | "verified" | "expired";
  csdValidUntil: string | null;
  manifiestoSignedAt: string | null;
  defaultPayrollSeries: string;
  nextPayrollFolio: number;
  isActive: boolean;
}

type FacturapiOrganizationsClient = Pick<Facturapi, "organizations">;

const PAC_CIPHER_V2_PREFIX = "v2:";

function deriveAes256Key(rawSecret: string): Buffer {
  return createHash("sha256").update(rawSecret, "utf8").digest();
}

function resolvePrimaryEncryptionKey(): Buffer {
  const rawSecret = process.env.FACTURAPI_KEY_ENCRYPTION_SECRET?.trim();
  if (!rawSecret) {
    throw new Error(
      "Falta FACTURAPI_KEY_ENCRYPTION_SECRET para cifrar o descifrar llaves PAC."
    );
  }
  return deriveAes256Key(rawSecret);
}

function resolveLegacyEncryptionKey(): Buffer | null {
  if (process.env.FACTURAPI_ALLOW_LEGACY_KEY_FALLBACK !== "true") {
    return null;
  }
  const legacySecret = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return legacySecret ? deriveAes256Key(legacySecret) : null;
}

function decryptAes256GcmParts(parts: string[], key: Buffer): string {
  if (parts.length !== 3) {
    throw new Error("Formato de secreto PAC cifrado inválido.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function encryptPacSecret(plaintext: string): string {
  const key = resolvePrimaryEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${PAC_CIPHER_V2_PREFIX}${iv.toString("base64")}.${authTag.toString("base64")}.${encrypted.toString("base64")}`;
}

export function decryptPacSecret(ciphertext: string): string {
  if (ciphertext.startsWith(PAC_CIPHER_V2_PREFIX)) {
    const payload = ciphertext.slice(PAC_CIPHER_V2_PREFIX.length);
    return decryptAes256GcmParts(payload.split("."), resolvePrimaryEncryptionKey());
  }

  const parts = ciphertext.split(".");
  if (parts.length !== 3) {
    throw new Error("Formato de secreto PAC cifrado inválido.");
  }

  const primaryRaw = process.env.FACTURAPI_KEY_ENCRYPTION_SECRET?.trim();
  if (primaryRaw) {
    try {
      return decryptAes256GcmParts(parts, deriveAes256Key(primaryRaw));
    } catch {
      // Intenta fallback legacy solo si está explícitamente habilitado durante la ventana de rotación
    }
  }

  const legacyKey = resolveLegacyEncryptionKey();
  if (legacyKey) {
    const decrypted = decryptAes256GcmParts(parts, legacyKey);
    console.warn("[pac-crypto] Legacy PAC ciphertext decrypted; re-encryption to v2 pending.");
    return decrypted;
  }

  throw new Error("No se pudo descifrar el secreto PAC con FACTURAPI_KEY_ENCRYPTION_SECRET.");
}

function toPublicConfig(row: CompanyPacConfigRow): CompanyPacPublicConfig {
  return {
    companyId: row.company_id,
    provider: row.provider === "facturapi" ? "facturapi" : "sandbox",
    environment: row.environment === "live" ? "live" : "test",
    facturapiOrganizationId: row.facturapi_organization_id,
    csdStatus: (row.csd_status as CompanyPacPublicConfig["csdStatus"]) || "pending",
    csdValidUntil: row.csd_valid_until,
    manifiestoSignedAt: row.manifiesto_signed_at,
    defaultPayrollSeries: row.default_payroll_series,
    nextPayrollFolio: row.next_payroll_folio,
    isActive: row.is_active,
  };
}

function formatFacturapiError(error: unknown, fallback: string): Error {
  if (error instanceof FacturapiError) {
    return new Error(error.message || fallback);
  }
  return error instanceof Error ? error : new Error(fallback);
}

export class FacturapiMultiRfcService {
  private readonly userClient?: FacturapiOrganizationsClient;

  constructor(
    private readonly adminSupabase: SupabaseClient<Database>,
    userClient?: FacturapiOrganizationsClient
  ) {
    this.userClient = userClient;
  }

  private getUserClient(): FacturapiOrganizationsClient {
    if (this.userClient) return this.userClient;
    const userKey = process.env.FACTURAPI_USER_KEY?.trim();
    if (!userKey) {
      throw new Error(
        "Falta la variable de entorno FACTURAPI_USER_KEY (sk_user_...) para administrar organizaciones Multi-RFC en Facturapi."
      );
    }
    return new Facturapi(userKey, { headers: { "Accept-Language": "es" } });
  }

  async getCompanyPacConfig(companyId: string): Promise<CompanyPacPublicConfig | null> {
    if (!companyId) return null;
    const { data } = await this.adminSupabase
      .from("company_pac_configs")
      .select("*")
      .eq("company_id", companyId)
      .maybeSingle();

    return data ? toPublicConfig(data) : null;
  }

  async provisionOrganization(
    companyId: string,
    input: ProvisionFacturapiOrgInput
  ): Promise<CompanyPacPublicConfig> {
    if (!companyId) throw new Error("ID de empresa requerido.");

    const existing = await this.getCompanyPacConfig(companyId);
    const client = this.getUserClient();
    let orgId = existing?.facturapiOrganizationId ?? null;

    try {
      if (!orgId) {
        const created = await client.organizations.create({
          name: input.commercialName.trim(),
        });
        orgId = created.id;
      }

      await client.organizations.updateLegal(orgId, {
        name: input.commercialName.trim(),
        legal_name: input.legalName.trim(),
        tax_system: input.fiscalRegimeCode.trim(),
        address: { zip: input.fiscalZip.trim() },
      });

      const testApiKey = await client.organizations.getTestApiKey(orgId);
      const nowIso = new Date().toISOString();

      const { data: savedConfig, error: configErr } = await this.adminSupabase
        .from("company_pac_configs")
        .upsert(
          {
            company_id: companyId,
            provider: "facturapi",
            environment: existing?.environment ?? "test",
            facturapi_organization_id: orgId,
            csd_status: existing?.csdStatus ?? "pending",
            is_active: true,
            updated_at: nowIso,
          },
          { onConflict: "company_id" }
        )
        .select("*")
        .single();

      if (configErr || !savedConfig) {
        throw new Error(configErr?.message || "No se pudo guardar la configuración PAC.");
      }

      const { error: secretErr } = await this.adminSupabase
        .from("company_pac_secrets")
        .upsert(
          {
            company_id: companyId,
            encrypted_test_api_key: encryptPacSecret(testApiKey),
            updated_at: nowIso,
          },
          { onConflict: "company_id" }
        );

      if (secretErr) {
        throw new Error(secretErr.message);
      }

      return toPublicConfig(savedConfig);
    } catch (error) {
      throw formatFacturapiError(error, "Error al aprovisionar organización en Facturapi.");
    }
  }

  async uploadCompanyCsd(
    companyId: string,
    params: { cerBytes: Uint8Array; keyBytes: Uint8Array; password: string }
  ): Promise<CompanyPacPublicConfig> {
    const config = await this.getCompanyPacConfig(companyId);
    if (!config?.facturapiOrganizationId) {
      throw new Error("Primero crea la organización Facturapi de la empresa antes de subir el CSD.");
    }
    if (!params.password.trim()) {
      throw new Error("La contraseña de la llave privada (.key) del CSD es obligatoria.");
    }

    const client = this.getUserClient();
    try {
      const updatedOrg = await client.organizations.uploadCertificate(
        config.facturapiOrganizationId,
        params.cerBytes,
        params.keyBytes,
        params.password
      );

      const nowIso = new Date().toISOString();
      const certExpiresAt = updatedOrg.certificate?.expires_at
        ? new Date(updatedOrg.certificate.expires_at).toISOString()
        : null;
      const nextCsdStatus: CompanyPacPublicConfig["csdStatus"] = updatedOrg.is_production_ready
        ? "verified"
        : "uploaded";

      const { data: savedConfig, error } = await this.adminSupabase
        .from("company_pac_configs")
        .update({
          csd_status: nextCsdStatus,
          csd_valid_until: certExpiresAt,
          ...(updatedOrg.is_production_ready ? { manifiesto_signed_at: nowIso } : {}),
          updated_at: nowIso,
        })
        .eq("company_id", companyId)
        .select("*")
        .single();

      if (error || !savedConfig) {
        throw new Error(error?.message || "No se pudo actualizar el estado del CSD.");
      }

      return toPublicConfig(savedConfig);
    } catch (error) {
      throw formatFacturapiError(error, "No se pudo subir el Certificado de Sello Digital (CSD).");
    }
  }

  async syncOrganizationStatus(companyId: string): Promise<CompanyPacPublicConfig> {
    const config = await this.getCompanyPacConfig(companyId);
    if (!config?.facturapiOrganizationId) {
      throw new Error("La empresa aún no tiene una organización Facturapi vinculada.");
    }

    const client = this.getUserClient();
    try {
      const org = await client.organizations.retrieve(config.facturapiOrganizationId);
      const nowIso = new Date().toISOString();
      const certExpiresAt = org.certificate?.expires_at
        ? new Date(org.certificate.expires_at).toISOString()
        : config.csdValidUntil;

      let csdStatus: CompanyPacPublicConfig["csdStatus"] = "pending";
      if (org.is_production_ready) {
        csdStatus = "verified";
      } else if (org.certificate?.has_certificate) {
        const isExpired = certExpiresAt ? new Date(certExpiresAt).getTime() < Date.now() : false;
        csdStatus = isExpired ? "expired" : "uploaded";
      }

      const { data: savedConfig, error } = await this.adminSupabase
        .from("company_pac_configs")
        .update({
          csd_status: csdStatus,
          csd_valid_until: certExpiresAt,
          manifiesto_signed_at:
            org.is_production_ready ? (config.manifiestoSignedAt ?? nowIso) : config.manifiestoSignedAt,
          updated_at: nowIso,
        })
        .eq("company_id", companyId)
        .select("*")
        .single();

      if (error || !savedConfig) {
        throw new Error(error?.message || "No se pudo sincronizar el estado de la organización.");
      }

      return toPublicConfig(savedConfig);
    } catch (error) {
      throw formatFacturapiError(error, "Error al consultar la organización en Facturapi.");
    }
  }

  async switchEnvironment(
    companyId: string,
    environment: "test" | "live"
  ): Promise<CompanyPacPublicConfig> {
    const config = await this.getCompanyPacConfig(companyId);
    if (!config?.facturapiOrganizationId) {
      throw new Error("La empresa aún no tiene una organización Facturapi configurada.");
    }

    const nowIso = new Date().toISOString();

    if (environment === "live") {
      if (config.csdStatus !== "verified") {
        throw new Error(
          "Para activar producción (Live) primero debes subir tu CSD, firmar la Carta Manifiesto y sincronizar el estatus como Verificado."
        );
      }

      const { data: existingSecret } = await this.adminSupabase
        .from("company_pac_secrets")
        .select("encrypted_live_api_key")
        .eq("company_id", companyId)
        .maybeSingle();

      // Regla Facturapi: generar Live API Key una sola vez y persistirla cifrada (nunca por request).
      if (!existingSecret?.encrypted_live_api_key) {
        const client = this.getUserClient();
        try {
          const liveKey = await client.organizations.renewLiveApiKey(
            config.facturapiOrganizationId
          );
          const { error: secretErr } = await this.adminSupabase
            .from("company_pac_secrets")
            .upsert(
              {
                company_id: companyId,
                encrypted_live_api_key: encryptPacSecret(liveKey),
                updated_at: nowIso,
              },
              { onConflict: "company_id" }
            );
          if (secretErr) throw new Error(secretErr.message);
        } catch (error) {
          throw formatFacturapiError(error, "No se pudo generar la Live API Key de la organización.");
        }
      }
    }

    const { data: savedConfig, error } = await this.adminSupabase
      .from("company_pac_configs")
      .update({
        environment,
        is_active: true,
        updated_at: nowIso,
      })
      .eq("company_id", companyId)
      .select("*")
      .single();

    if (error || !savedConfig) {
      throw new Error(error?.message || "No se pudo actualizar el ambiente PAC.");
    }

    return toPublicConfig(savedConfig);
  }

  async resolveApiKeyForCompany(
    companyId: string
  ): Promise<{ apiKey: string; environment: "test" | "live"; organizationId: string } | null> {
    if (!companyId) return null;

    const [configRes, secretRes] = await Promise.all([
      this.adminSupabase
        .from("company_pac_configs")
        .select("provider, environment, facturapi_organization_id, is_active")
        .eq("company_id", companyId)
        .maybeSingle(),
      this.adminSupabase
        .from("company_pac_secrets")
        .select("encrypted_test_api_key, encrypted_live_api_key")
        .eq("company_id", companyId)
        .maybeSingle(),
    ]);

    const config = configRes.data;
    const secret = secretRes.data;
    if (
      !config ||
      !config.is_active ||
      config.provider !== "facturapi" ||
      !config.facturapi_organization_id ||
      !secret
    ) {
      return null;
    }

    const env: "test" | "live" = config.environment === "live" ? "live" : "test";
    const encrypted = env === "live" ? secret.encrypted_live_api_key : secret.encrypted_test_api_key;
    if (!encrypted) return null;

    return {
      apiKey: decryptPacSecret(encrypted),
      environment: env,
      organizationId: config.facturapi_organization_id,
    };
  }
}
