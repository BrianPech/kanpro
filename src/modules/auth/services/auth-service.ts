import { createClient } from "@/lib/supabase/client";
import { loginSchema, type LoginFormValues } from "../schemas/login.schema";
import {
  companyRegisterSchema,
  candidateRegisterSchema,
  candidateRegisterCredentialsSchema,
  type CompanyRegisterValues,
  type CandidateRegisterValues,
  type CandidateRegisterCredentialsInput,
} from "../schemas/register.schema";
import type { UserRole, AuthSuccessResponse } from "../types/auth.types";

function extractAuthErrorDetails(error: unknown): {
  code: string;
  message: string;
} {
  if (typeof error === "string") {
    return { code: "", message: error };
  }
  if (typeof error === "object" && error !== null) {
    const rawCode =
      "code" in error && typeof (error as { code: unknown }).code === "string"
        ? (error as { code: string }).code
        : "";
    const rawMessage =
      "message" in error &&
      typeof (error as { message: unknown }).message === "string"
        ? (error as { message: string }).message
        : "";
    return { code: rawCode.toLowerCase(), message: rawMessage };
  }
  return { code: "", message: "" };
}

export function translateSupabaseAuthError(
  error: unknown,
  fallback = "Ocurrió un error de autenticación. Inténtalo de nuevo."
): string {
  const { code, message } = extractAuthErrorDetails(error);
  const normalized = message.trim().toLowerCase();

  if (
    code === "invalid_credentials" ||
    normalized.includes("invalid login credentials") ||
    normalized.includes("invalid grant")
  ) {
    return "Correo electrónico o contraseña incorrectos.";
  }

  if (code === "user_banned" || normalized.includes("user is banned")) {
    return "Esta cuenta ha sido desactivada o suspendida.";
  }

  if (
    code === "email_not_confirmed" ||
    normalized.includes("email not confirmed")
  ) {
    return "Debes confirmar tu correo electrónico antes de iniciar sesión.";
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    normalized.includes("user already registered") ||
    normalized.includes("already been registered")
  ) {
    return "Ya existe una cuenta registrada con este correo electrónico. Por favor inicia sesión.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    normalized.includes("rate limit") ||
    normalized.includes("for security purposes, you can only request this")
  ) {
    return "Has realizado demasiadas solicitudes. Espera unos segundos e inténtalo de nuevo.";
  }

  if (
    code === "otp_expired" ||
    normalized.includes("token has expired") ||
    normalized.includes("token is invalid")
  ) {
    return "El código o enlace ha expirado o no es válido. Solicita uno nuevo.";
  }

  if (
    code === "same_password" ||
    normalized.includes("new password should be different")
  ) {
    return "La nueva contraseña debe ser diferente a la actual.";
  }

  if (
    code === "weak_password" ||
    normalized.includes("password should be at least")
  ) {
    return "La contraseña no cumple con los requisitos mínimos de seguridad.";
  }

  if (code === "user_not_found" || normalized.includes("user not found")) {
    return "Correo electrónico o contraseña incorrectos.";
  }

  if (normalized.includes("failed to fetch")) {
    return "Error de conexión. Verifica tu internet e inténtalo de nuevo.";
  }

  return fallback;
}

function toLocalizedAuthError(error: unknown): Error {
  return new Error(translateSupabaseAuthError(error));
}

export const authService = {
  async signIn(data: LoginFormValues): Promise<AuthSuccessResponse> {
    // 1. Validar estrictamente datos de entrada con Zod
    const validatedData = loginSchema.parse(data);

    const supabase = createClient();
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: validatedData.email,
        password: validatedData.password,
      });

    if (authError) throw toLocalizedAuthError(authError);

    if (authData.user) {
      // 1. Authoritative check from profiles table
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .maybeSingle();

      let role: UserRole = "candidate";
      if (profile?.role === "admin" || profile?.role === "company" || profile?.role === "candidate") {
        role = profile.role as UserRole;
      } else {
        const metaRole = authData.user.user_metadata?.role;
        role = metaRole === "company" ? "company" : "candidate";
      }

      return { user: authData.user, session: authData.session, role };
    }

    throw new Error("No se pudieron obtener los datos del usuario");
  },

  async signUpCompany(
    data: CompanyRegisterValues
  ): Promise<AuthSuccessResponse> {
    // 1. Validar estrictamente datos de entrada con Zod
    const validatedData = companyRegisterSchema.parse(data);

    const supabase = createClient();
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "";

    const userFullName = validatedData.full_name?.trim();

    // 2. Crear usuario en Supabase Auth con metadata de rol 'company'
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: validatedData.email,
      password: validatedData.password,
      options: {
        emailRedirectTo: `${origin}/auth/callback?role=company&redirectTo=/onboarding`,
        data: {
          role: "company" satisfies UserRole,
          ...(userFullName ? { full_name: userFullName } : {}),
        },
      },
    });

    if (authError) throw toLocalizedAuthError(authError);

    // Check if user already exists (Supabase returns empty identities when email is already registered)
    if (authData.user && Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
      throw new Error("Ya existe una cuenta registrada con este correo electrónico. Por favor inicia sesión.");
    }

    // Auto sign-in to establish authenticated session if session is not returned immediately
    if (authData.user && !authData.session) {
      try {
        const { data: signInData } = await supabase.auth.signInWithPassword({
          email: validatedData.email,
          password: validatedData.password,
        });
        if (signInData?.session) {
          authData.session = signInData.session;
          if (signInData.user) {
            authData.user = signInData.user;
          }
        }
      } catch (err) {
        console.warn("Auto sign-in after company registration skipped:", err);
      }
    }

    if (authData.user) {
      return { user: authData.user, session: authData.session, role: "company" };
    }

    throw new Error("No se pudieron obtener los datos del usuario");
  },

  async signUpCandidate(
    data: CandidateRegisterValues,
    options?: { emailRedirectTo?: string }
  ): Promise<AuthSuccessResponse> {
    // 1. Validar estrictamente datos de entrada con Zod
    const validatedData = candidateRegisterSchema.parse(data);

    const supabase = createClient();
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "";

    // 2. Crear usuario en Supabase Auth con metadata de rol 'candidate'
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: validatedData.email,
      password: validatedData.password,
      options: {
        emailRedirectTo:
          options?.emailRedirectTo || `${origin}/auth/callback?role=candidate`,
        data: {
          role: "candidate" satisfies UserRole,
          full_name: validatedData.fullName,
          birth_date: validatedData.birthDate,
          whatsapp_number: validatedData.whatsappNumber,
        },
      },
    });

    if (authError) throw toLocalizedAuthError(authError);

    // Check if user already exists (Supabase returns empty identities when email is already registered)
    if (authData.user && Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
      throw new Error("Ya existe una cuenta registrada con este correo electrónico. Por favor inicia sesión.");
    }

    // Auto sign-in to establish authenticated session if session is not returned immediately
    if (authData.user && !authData.session) {
      try {
        const { data: signInData } = await supabase.auth.signInWithPassword({
          email: validatedData.email,
          password: validatedData.password,
        });
        if (signInData?.session) {
          authData.session = signInData.session;
          if (signInData.user) {
            authData.user = signInData.user;
          }
        }
      } catch (err) {
        console.warn("Auto sign-in after candidate registration skipped:", err);
      }
    }

    if (authData.user) {
      return { user: authData.user, session: authData.session, role: "candidate" };
    }

    throw new Error("No se pudieron obtener los datos del usuario");
  },

  async signUpCandidateCredentials(
    data: CandidateRegisterCredentialsInput
  ): Promise<AuthSuccessResponse> {
    const validatedData = candidateRegisterCredentialsSchema.parse(data);

    const supabase = createClient();
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "";

    const fullName =
      validatedData.intent === "hire_services"
        ? `${validatedData.firstName ?? ""} ${validatedData.lastName ?? ""}`.trim()
        : undefined;
    const redirectAfterAuth = "/dashboard/candidate";

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: validatedData.email,
      password: validatedData.password,
      options: {
        emailRedirectTo: `${origin}/auth/callback?role=candidate&redirectTo=${encodeURIComponent(redirectAfterAuth)}`,
        data: {
          role: "candidate" satisfies UserRole,
          registration_intent: validatedData.intent,
          ...(fullName ? { full_name: fullName } : {}),
        },
      },
    });

    if (authError) throw toLocalizedAuthError(authError);

    if (
      authData.user &&
      Array.isArray(authData.user.identities) &&
      authData.user.identities.length === 0
    ) {
      throw new Error(
        "Ya existe una cuenta registrada con este correo electrónico. Por favor inicia sesión."
      );
    }

    if (authData.user && !authData.session) {
      try {
        const { data: signInData } = await supabase.auth.signInWithPassword({
          email: validatedData.email,
          password: validatedData.password,
        });
        if (signInData?.session) {
          authData.session = signInData.session;
          if (signInData.user) {
            authData.user = signInData.user;
          }
        }
      } catch (err) {
        console.warn("Auto sign-in after candidate registration skipped:", err);
      }
    }

    if (authData.user) {
      return { user: authData.user, session: authData.session, role: "candidate" };
    }

    throw new Error("No se pudieron obtener los datos del usuario");
  },

  async resendVerificationEmail(email: string): Promise<void> {
    const supabase = createClient();
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "";

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) throw toLocalizedAuthError(error);
  },

  async verifyEmailOtp(
    email: string,
    token: string
  ): Promise<AuthSuccessResponse> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.trim();

    if (!cleanEmail) {
      throw new Error("No se encontró el correo electrónico a verificar.");
    }
    if (!/^\d{6}$/.test(cleanToken)) {
      throw new Error("Ingresa el código de 6 dígitos enviado a tu correo.");
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: "signup",
    });

    if (error) throw toLocalizedAuthError(error);

    if (data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      let role: UserRole = "candidate";
      if (
        profile?.role === "admin" ||
        profile?.role === "company" ||
        profile?.role === "candidate"
      ) {
        role = profile.role as UserRole;
      } else {
        const metaRole = data.user.user_metadata?.role;
        role = metaRole === "company" ? "company" : "candidate";
      }

      return { user: data.user, session: data.session, role };
    }

    throw new Error("No se pudo verificar el código. Inténtalo de nuevo.");
  },

  async resetPasswordForEmail(email: string): Promise<void> {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SITE_URL || "";

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });

    if (error) throw toLocalizedAuthError(error);
  },

  async updatePassword(password: string): Promise<void> {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) throw toLocalizedAuthError(error);
  },

  async signInWithPhoneOtp(
    phone: string,
    channel: "whatsapp" | "sms" = "whatsapp"
  ): Promise<void> {
    const supabase = createClient();
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, "");
    const formattedPhone = cleanPhone.startsWith("+")
      ? cleanPhone
      : `+52${cleanPhone}`;

    const { error } = await supabase.auth.signInWithOtp({
      phone: formattedPhone,
      options: {
        channel,
      },
    });

    if (error) throw toLocalizedAuthError(error);
  },

  async verifyPhoneOtp(
    phone: string,
    token: string
  ): Promise<AuthSuccessResponse> {
    const supabase = createClient();
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, "");
    const formattedPhone = cleanPhone.startsWith("+")
      ? cleanPhone
      : `+52${cleanPhone}`;

    const { data, error } = await supabase.auth.verifyOtp({
      phone: formattedPhone,
      token,
      type: "sms",
    });

    if (error) throw toLocalizedAuthError(error);

    if (data.user) {
      // 1. Authoritative check from profiles table
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      let role: UserRole = "candidate";
      if (profile?.role === "admin" || profile?.role === "company" || profile?.role === "candidate") {
        role = profile.role as UserRole;
      } else {
        const metaRole = data.user.user_metadata?.role;
        role = metaRole === "company" ? "company" : "candidate";
      }

      return { user: data.user, session: data.session, role };
    }

    throw new Error("No se pudieron obtener los datos del usuario");
  },

  async signInWithOAuth(
    provider: "google" | "linkedin_oidc",
    role?: UserRole,
    redirectTo?: string,
    intent?: "job_seeker" | "hire_services"
  ): Promise<void> {
    const supabase = createClient();
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "";

    const params = new URLSearchParams({ role: role || "candidate" });
    if (redirectTo) params.set("redirectTo", redirectTo);
    if (intent) params.set("intent", intent);

    const callbackUrl = `${origin}/auth/callback?${params.toString()}`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: callbackUrl,
      },
    });

    if (error) throw toLocalizedAuthError(error);
  },
};
