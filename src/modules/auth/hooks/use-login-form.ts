import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { loginSchema, type LoginFormValues } from "../schemas/login.schema";
import {
  authService,
  translateSupabaseAuthError,
} from "../services/auth-service";

function isSafeRelativeRedirect(path: string | null | undefined): path is string {
  if (!path) return false;
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    return false;
  }
  try {
    const base =
      typeof window !== "undefined" ? window.location.origin : "http://localhost";
    return new URL(path, base).origin === base;
  } catch {
    return false;
  }
}

export function useLoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const notice = searchParams?.get("notice");
    if (notice === "account-deleted") {
      toast.info("Cuenta desactivada correctamente", {
        description: "Tu solicitud de baja y derechos ARCO han sido procesados.",
      });
    }
  }, [searchParams]);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    try {
      // 1. Iniciar sesión a través de authService (que ejecuta validación Zod estricta)
      const { role } = await authService.signIn(values);

      toast.success("¡Bienvenido de nuevo!");

      // 2. Extract redirectTo parameter or default to role-based dashboard
      const redirectToParam =
        searchParams?.get("redirectTo") || searchParams?.get("next");
      const validRedirect = isSafeRelativeRedirect(redirectToParam)
        ? redirectToParam
        : undefined;

      // Mantiene el spinner activo hasta que complete la navegación
      setIsRedirecting(true);

      if (validRedirect) {
        router.push(validRedirect);
      } else if (role === "admin") {
        router.push("/dashboard/admin");
      } else if (role === "company") {
        router.push("/dashboard/company");
      } else {
        router.push("/dashboard/candidate");
      }

      router.refresh();
    } catch (error: unknown) {
      setIsRedirecting(false);
      console.error("Error en inicio de sesión:", error);
      const errorMessage = translateSupabaseAuthError(
        error,
        "Correo electrónico o contraseña incorrectos."
      );
      setSubmitError(errorMessage);
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitError(null);
    setIsGoogleSubmitting(true);
    try {
      const redirectToParam =
        searchParams?.get("redirectTo") || searchParams?.get("next");
      const validRedirect = isSafeRelativeRedirect(redirectToParam)
        ? redirectToParam
        : undefined;

      await authService.signInWithOAuth("google", undefined, validRedirect);
    } catch (error: unknown) {
      console.error("Error en inicio de sesión con Google:", error);
      const errorMessage = translateSupabaseAuthError(
        error,
        "No se pudo conectar con Google. Intenta de nuevo."
      );
      setSubmitError(errorMessage);
      setIsGoogleSubmitting(false);
    }
  };

  return {
    register: form.register,
    handleSubmit: form.handleSubmit,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting || isRedirecting,
    isGoogleSubmitting,
    submitError,
    showPassword,
    setShowPassword,
    onSubmit,
    handleGoogleSignIn,
  };
}
