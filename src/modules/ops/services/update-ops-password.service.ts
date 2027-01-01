import type { UpdateOpsPasswordInput } from "../schemas/update-password.schema";

export type OpsPasswordErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "validation_error"
  | "same_password"
  | "invalid_current_password"
  | "update_failed";

export interface OpsPasswordAuthClient {
  signInWithPassword: (credentials: {
    email: string;
    password: string;
  }) => Promise<{ error: { message: string } | null }>;
  updateUser: (attributes: {
    password: string;
  }) => Promise<{ error: { message: string } | null }>;
  signOut: (options?: {
    scope?: "global" | "local" | "others";
  }) => Promise<{ error: { message: string } | null }>;
}

export type UpdateOpsPasswordServiceResult =
  | { ok: true; otherSessionsRevoked: boolean }
  | { ok: false; code: OpsPasswordErrorCode; detail?: string };

export async function updateOpsPasswordService(
  auth: OpsPasswordAuthClient,
  userEmail: string,
  input: UpdateOpsPasswordInput
): Promise<UpdateOpsPasswordServiceResult> {
  if (input.newPassword === input.currentPassword) {
    return { ok: false, code: "same_password" };
  }

  const { error: verifyError } = await auth.signInWithPassword({
    email: userEmail,
    password: input.currentPassword,
  });

  if (verifyError) {
    return { ok: false, code: "invalid_current_password" };
  }

  const { error: updateError } = await auth.updateUser({
    password: input.newPassword,
  });

  if (updateError) {
    return {
      ok: false,
      code: "update_failed",
      detail: updateError.message,
    };
  }

  if (!input.revokeOtherSessions) {
    return { ok: true, otherSessionsRevoked: false };
  }

  const { error: signOutError } = await auth.signOut({ scope: "others" });
  return {
    ok: true,
    otherSessionsRevoked: !signOutError,
  };
}
