export interface OpsTwoFactorItem {
  id: string;
  friendlyName: string;
  createdAt: string;
}

export interface OpsTwoFactorEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

interface RawFactor {
  id: string;
  friendly_name?: string;
  factor_type?: string;
  status: string;
  created_at: string;
}

export interface OpsMfaClient {
  listFactors: () => Promise<{
    data: { totp: RawFactor[]; all?: RawFactor[] } | null;
    error: { message: string } | null;
  }>;
  enroll: (params: {
    factorType: "totp";
    friendlyName?: string;
  }) => Promise<{
    data: {
      id: string;
      totp: { qr_code: string; secret: string; uri: string };
    } | null;
    error: { message: string } | null;
  }>;
  challengeAndVerify: (params: {
    factorId: string;
    code: string;
  }) => Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
  unenroll: (params: { factorId: string }) => Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
}

export async function listOpsTwoFactorFactors(
  mfa: OpsMfaClient
): Promise<OpsTwoFactorItem[]> {
  const { data, error } = await mfa.listFactors();
  if (error || !data) return [];

  const source = data.all ?? data.totp;
  return source
    .filter(
      (factor) =>
        factor.status === "verified" &&
        (!factor.factor_type || factor.factor_type === "totp")
    )
    .map((factor) => ({
      id: factor.id,
      friendlyName: factor.friendly_name?.trim() || "",
      createdAt: factor.created_at,
    }));
}

export async function startOpsTwoFactorEnrollment(
  mfa: OpsMfaClient,
  friendlyName?: string
): Promise<
  | { ok: true; data: OpsTwoFactorEnrollment }
  | { ok: false; detail: string }
> {
  const { data: existing } = await mfa.listFactors();
  const unverified = (existing?.all ?? existing?.totp ?? []).filter(
    (factor) =>
      factor.status === "unverified" &&
      (!factor.factor_type || factor.factor_type === "totp")
  );

  for (const stale of unverified) {
    await mfa.unenroll({ factorId: stale.id });
  }

  const { data, error } = await mfa.enroll({
    factorType: "totp",
    friendlyName,
  });

  if (error || !data) {
    return {
      ok: false,
      detail: error?.message ?? "No se pudo iniciar la activación.",
    };
  }

  return {
    ok: true,
    data: {
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    },
  };
}

export async function verifyOpsTwoFactorEnrollment(
  mfa: OpsMfaClient,
  factorId: string,
  code: string
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { error } = await mfa.challengeAndVerify({ factorId, code });
  if (error) {
    return { ok: false, detail: error.message };
  }
  return { ok: true };
}

export async function removeOpsTwoFactorFactor(
  mfa: OpsMfaClient,
  factorId: string
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { error } = await mfa.unenroll({ factorId });
  if (error) {
    return { ok: false, detail: error.message };
  }
  return { ok: true };
}

export async function disableAllOpsTwoFactor(
  mfa: OpsMfaClient
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const factors = await listOpsTwoFactorFactors(mfa);
  for (const factor of factors) {
    const { error } = await mfa.unenroll({ factorId: factor.id });
    if (error) {
      return { ok: false, detail: error.message };
    }
  }
  return { ok: true };
}
