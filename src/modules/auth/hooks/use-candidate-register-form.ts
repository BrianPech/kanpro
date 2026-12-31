import { useCallback, useState } from "react";
import { useForm, useWatch, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  candidateRegisterCredentialsSchema,
  type CandidateRegisterCredentialsInput,
  type CandidateRegisterCredentialsValues,
  type CandidateRegistrationIntent,
} from "../schemas/register.schema";
import { authService } from "../services/auth-service";

export function useCandidateRegisterForm(
  initialIntent: CandidateRegistrationIntent = "job_seeker"
) {
  const [selectedIntent, setSelectedIntent] =
    useState<CandidateRegistrationIntent>(initialIntent);
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const router = useRouter();

  const form = useForm<
    CandidateRegisterCredentialsInput,
    unknown,
    CandidateRegisterCredentialsValues
  >({
    resolver: zodResolver(candidateRegisterCredentialsSchema),
    defaultValues: {
      intent: initialIntent,
      firstName: "",
      lastName: "",
      email: "",
      password: "",
    },
    mode: "onTouched",
  });

  const passwordValue =
    useWatch({ control: form.control, name: "password", defaultValue: "" }) ??
    "";

  const setIntent = useCallback(
    (nextIntent: CandidateRegistrationIntent) => {
      setSelectedIntent(nextIntent);
      form.setValue("intent", nextIntent, {
        shouldValidate: false,
        shouldDirty: true,
        shouldTouch: true,
      });
      if (nextIntent === "job_seeker") {
        form.clearErrors(["firstName", "lastName"]);
      }
    },
    [form]
  );

  const onSubmit: SubmitHandler<CandidateRegisterCredentialsValues> = async (
    data
  ) => {
    try {
      const response = await authService.signUpCandidateCredentials(data);

      if (!response.session || !response.user?.email_confirmed_at) {
        toast.success("Cuenta creada", {
          description:
            "Por favor confirma tu correo electrónico para activar tu cuenta.",
        });
        router.push(
          `/verify-email?email=${encodeURIComponent(data.email)}&intent=${encodeURIComponent(data.intent)}`
        );
        return;
      }

      toast.success("Cuenta creada", {
        description:
          data.intent === "hire_services"
            ? "Bienvenido a K'anPro. Ya puedes explorar el marketplace de servicios."
            : "Bienvenido a K'anPro. Ya puedes explorar vacantes y completar tu perfil.",
      });

      router.push("/dashboard/candidate");
      router.refresh();
    } catch (error: unknown) {
      console.error("Error capturado en onSubmit de candidato:", error);
      let errorMessage =
        "No se pudo crear la cuenta de candidato. Inténtalo de nuevo.";

      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof (error as { message: unknown }).message === "string"
      ) {
        errorMessage = (error as { message: string }).message;
      } else if (typeof error === "string") {
        errorMessage = error;
      }

      toast.error("Error al registrar", {
        description: errorMessage,
      });
    }
  };

  const handleGoogleSignUp = useCallback(async () => {
    if (isGoogleLoading) return;
    setIsGoogleLoading(true);
    try {
      await authService.signInWithOAuth(
        "google",
        "candidate",
        "/dashboard/candidate",
        selectedIntent
      );
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo conectar con Google. Inténtalo de nuevo.";
      toast.error("Error al continuar con Google", { description: message });
      setIsGoogleLoading(false);
    }
  }, [selectedIntent, isGoogleLoading]);

  return {
    register: form.register,
    handleSubmit: form.handleSubmit(onSubmit),
    handleGoogleSignUp,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting,
    isGoogleLoading,
    showPassword,
    setShowPassword,
    passwordValue,
    selectedIntent,
    setIntent,
  };
}
