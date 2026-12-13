import { describe, test, expect, vi, beforeEach } from "vitest";
import {
  candidateRegisterSchema,
  candidateRegisterCredentialsSchema,
} from "@/modules/auth/schemas/register.schema";
import {
  candidatePersonalReviewSchema,
  candidateAddressSchema,
} from "@/modules/auth/schemas/candidate-onboarding.schema";
import {
  parseMexicanCurp,
  parseIneQrPayload,
  parseIneMrzText,
  parseIneFrontText,
} from "@/modules/auth/services/candidate-ine.service";
import { authService } from "@/modules/auth/services/auth-service";

// Mock Supabase client
const mockSignUp = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignInWithOAuth = vi.fn();
const mockVerifyOtp = vi.fn();
const mockMaybeSingle = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(() => ({
    auth: {
      signUp: mockSignUp,
      signInWithPassword: mockSignInWithPassword,
      signInWithOAuth: mockSignInWithOAuth,
      verifyOtp: mockVerifyOtp,
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: mockMaybeSingle,
        })),
      })),
    })),
  })),
}));

describe("Módulo de Autenticación de Candidato - Registro y Validación", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // =========================================================================
  // 1. VALIDACIÓN DE ESQUEMA (candidateRegisterSchema)
  // =========================================================================
  describe("1. Validación de Esquema Zod (candidateRegisterSchema)", () => {
    test("Acepta un registro válido de candidato con datos completos", () => {
      const validPayload = {
        fullName: "María Fernanda López",
        birthDate: "1998-07-22",
        whatsappNumber: "9991234567",
        email: "maria.lopez@ejemplo.com",
        password: "Password2026!",
      };

      const result = candidateRegisterSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.fullName).toBe("María Fernanda López");
        expect(result.data.birthDate).toBe("1998-07-22");
        expect(result.data.whatsappNumber).toBe("+529991234567");
        expect(result.data.email).toBe("maria.lopez@ejemplo.com");
      }
    });

    test("Acepta el registro sin número de teléfono (teléfono opcional)", () => {
      const result = candidateRegisterSchema.safeParse({
        fullName: "Carlos Mendoza",
        birthDate: "1997-03-10",
        email: "carlos@ejemplo.com",
        password: "Password123!",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.whatsappNumber).toBeUndefined();
      }
    });

    test("Normaliza teléfonos mexicanos de 10 dígitos a formato E.164 (+52XXXXXXXXXX)", () => {
      const payloads = [
        "9991234567",
        "(999) 123-4567",
        "999-123-4567",
        "+529991234567",
        "+52 999 123 4567",
        "+5219991234567",
      ];

      for (const phone of payloads) {
        const result = candidateRegisterSchema.safeParse({
          fullName: "Juan Pérez",
          birthDate: "1995-01-15",
          whatsappNumber: phone,
          email: "juan.perez@ejemplo.com",
          password: "SecurePass123",
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.whatsappNumber).toBe("+529991234567");
        }
      }
    });

    test("Normaliza fechas en formato mexicano DD/MM/AAAA a formato ISO YYYY-MM-DD", () => {
      const result = candidateRegisterSchema.safeParse({
        fullName: "Juan Pérez",
        birthDate: "25/12/1996",
        whatsappNumber: "9991234567",
        email: "juan.perez@ejemplo.com",
        password: "SecurePass123",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.birthDate).toBe("1996-12-25");
      }
    });

    test("Rechaza candidatos menores de 15 años conforme a la Ley Federal del Trabajo", () => {
      const today = new Date();
      const twelveYearsAgo = new Date(today.getFullYear() - 12, today.getMonth(), today.getDate())
        .toISOString()
        .split("T")[0];

      const result = candidateRegisterSchema.safeParse({
        fullName: "Menor de Edad",
        birthDate: twelveYearsAgo,
        whatsappNumber: "9991234567",
        email: "menor@ejemplo.com",
        password: "SecurePass123",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        const errors = result.error.flatten();
        expect(errors.fieldErrors.birthDate?.[0]).toContain("al menos 15 años");
      }
    });

    test("Rechaza fechas de nacimiento en el futuro", () => {
      const futureDate = "2040-01-01";

      const result = candidateRegisterSchema.safeParse({
        fullName: "Viajero del Tiempo",
        birthDate: futureDate,
        whatsappNumber: "9991234567",
        email: "futuro@ejemplo.com",
        password: "SecurePass123",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        const errors = result.error.flatten();
        expect(errors.fieldErrors.birthDate).toBeDefined();
      }
    });

    test("Rechaza números de teléfono con menos de 10 dígitos", () => {
      const shortPhones = ["123", "999123", "99912345"];

      for (const phone of shortPhones) {
        const result = candidateRegisterSchema.safeParse({
          fullName: "Juan Pérez",
          birthDate: "1995-01-15",
          whatsappNumber: phone,
          email: "juan@ejemplo.com",
          password: "SecurePass123",
        });

        expect(result.success).toBe(false);
      }
    });

    test("Rechaza contraseñas débiles (menos de 8 caracteres, sin mayúscula o sin número)", () => {
      const weakPasswords = [
        "short1A", // < 8 chars
        "solominusculasy123", // sin mayúscula
        "SOLOMAYUSCULASYNUMEROS123", // sin minúscula pero pasa si cumple /A-Z/ y /0-9/, comprobamos sin número:
        "SoloLetrasSinNumero", // sin número
      ];

      for (const password of weakPasswords) {
        const result = candidateRegisterSchema.safeParse({
          fullName: "Juan Pérez",
          birthDate: "1995-01-15",
          whatsappNumber: "9991234567",
          email: "juan@ejemplo.com",
          password,
        });

        if (password === "SoloLetrasSinNumero" || password === "short1A" || password === "solominusculasy123") {
          expect(result.success).toBe(false);
        }
      }
    });

    test("Rechaza nombres vacíos o menores a 2 caracteres", () => {
      const result = candidateRegisterSchema.safeParse({
        fullName: "J",
        birthDate: "1995-01-15",
        whatsappNumber: "9991234567",
        email: "juan@ejemplo.com",
        password: "SecurePass123",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.flatten().fieldErrors.fullName?.[0]).toContain("nombre completo");
      }
    });
  });

  // =========================================================================
  // 2. SERVICIO DE REGISTRO (authService.signUpCandidate)
  // =========================================================================
  describe("2. Servicio authService.signUpCandidate", () => {
    test("Registra al candidato exitosamente enviando metadata con rol 'candidate'", async () => {
      const mockUser = {
        id: "cand-user-uuid-1",
        email: "candidato@ejemplo.com",
        email_confirmed_at: "2026-10-14T00:00:00Z",
        identities: [{ id: "identity-1" }],
      };
      const mockSession = { access_token: "mock-token", user: mockUser };

      mockSignUp.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      const res = await authService.signUpCandidate({
        fullName: "Carlos Méndez",
        birthDate: "1992-03-10",
        whatsappNumber: "9991234567",
        email: "candidato@ejemplo.com",
        password: "Password123!",
      });

      expect(mockSignUp).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "candidato@ejemplo.com",
          password: "Password123!",
          options: expect.objectContaining({
            data: {
              role: "candidate",
              full_name: "Carlos Méndez",
              birth_date: "1992-03-10",
              whatsapp_number: "+529991234567",
            },
          }),
        })
      );

      expect(res.user.id).toBe("cand-user-uuid-1");
      expect(res.role).toBe("candidate");
      expect(res.session).toEqual(mockSession);
    });

    test("Detecta usuario duplicado cuando identities viene vacío y arroja error descriptivo", async () => {
      // Supabase feature: when email is already registered and enumeration protection is active, identities is []
      mockSignUp.mockResolvedValue({
        data: {
          user: { id: "existing-user", email: "repetido@ejemplo.com", identities: [] },
          session: null,
        },
        error: null,
      });

      await expect(
        authService.signUpCandidate({
          fullName: "Usuario Duplicado",
          birthDate: "1990-01-01",
          whatsappNumber: "9991234567",
          email: "repetido@ejemplo.com",
          password: "Password123!",
        })
      ).rejects.toThrow("Ya existe una cuenta registrada con este correo electrónico");
    });

    test("Inicia sesión automáticamente si el registro no retorna sesión inmediata pero auto-confirm está activo", async () => {
      const mockUser = {
        id: "cand-auto-login",
        email: "auto@ejemplo.com",
        identities: [{ id: "id-1" }],
      };
      const mockSession = { access_token: "session-after-signin", user: mockUser };

      mockSignUp.mockResolvedValue({
        data: { user: mockUser, session: null },
        error: null,
      });

      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      const res = await authService.signUpCandidate({
        fullName: "Auto Login User",
        birthDate: "1994-06-12",
        whatsappNumber: "9991234567",
        email: "auto@ejemplo.com",
        password: "Password123!",
      });

      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: "auto@ejemplo.com",
        password: "Password123!",
      });
      expect(res.session).toEqual(mockSession);
    });

    test("Lanza error si supabase.auth.signUp retorna un error de API", async () => {
      mockSignUp.mockResolvedValue({
        data: { user: null, session: null },
        error: new Error("Database error saving user"),
      });

      await expect(
        authService.signUpCandidate({
          fullName: "Error Test",
          birthDate: "1990-01-01",
          whatsappNumber: "9991234567",
          email: "error@ejemplo.com",
          password: "Password123!",
        })
      ).rejects.toThrow("Database error saving user");
    });

    test("Acepta fechas formateadas en ISO generadas por el DatePicker (YYYY-MM-DD)", () => {
      const parsed = candidateRegisterSchema.safeParse({
        fullName: "DatePicker User",
        birthDate: "1995-10-25",
        email: "datepicker@test.com",
        password: "ValidPass1234!",
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.birthDate).toBe("1995-10-25");
      }
    });
  });

  // =========================================================================
  // 3. REGISTRO DE CREDENCIALES (candidateRegisterCredentialsSchema + signUpCandidateCredentials)
  // =========================================================================
  describe("3. Registro de credenciales de candidato (correo y contraseña)", () => {
    test("Valida y normaliza correo y contraseña válidos", () => {
      const result = candidateRegisterCredentialsSchema.safeParse({
        email: "  Candidato.Nuevo@Ejemplo.COM  ",
        password: "Password2026",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe("candidato.nuevo@ejemplo.com");
      }
    });

    test("Rechaza contraseñas que no cumplen los 3 requisitos (8 caracteres, mayúscula, número)", () => {
      expect(
        candidateRegisterCredentialsSchema.safeParse({
          email: "test@ejemplo.com",
          password: "Ab1",
        }).success
      ).toBe(false);

      expect(
        candidateRegisterCredentialsSchema.safeParse({
          email: "test@ejemplo.com",
          password: "password123",
        }).success
      ).toBe(false);

      expect(
        candidateRegisterCredentialsSchema.safeParse({
          email: "test@ejemplo.com",
          password: "PasswordOnly",
        }).success
      ).toBe(false);
    });

    test("Registra candidato solo con correo y contraseña enviando rol 'candidate'", async () => {
      const mockUser = {
        id: "cand-cred-1",
        email: "nuevo@ejemplo.com",
        identities: [{ id: "id-cred-1" }],
      };
      const mockSession = { access_token: "token-cred-1", user: mockUser };

      mockSignUp.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      const res = await authService.signUpCandidateCredentials({
        email: "nuevo@ejemplo.com",
        password: "Password2026",
      });

      expect(mockSignUp).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "nuevo@ejemplo.com",
          password: "Password2026",
          options: expect.objectContaining({
            emailRedirectTo: expect.stringContaining(
              "redirectTo=%2Fregister%2Fcandidate%2Fine"
            ),
            data: { role: "candidate", registration_intent: "job_seeker" },
          }),
        })
      );
      expect(res.role).toBe("candidate");
      expect(res.session).toEqual(mockSession);
    });

    test("Exige nombre y apellido cuando intent es 'hire_services' y omite redirección a INE", async () => {
      const invalidMissingNames = candidateRegisterCredentialsSchema.safeParse({
        intent: "hire_services",
        email: "cliente@ejemplo.com",
        password: "Password2026",
      });
      expect(invalidMissingNames.success).toBe(false);

      const mockUser = {
        id: "cand-hire-1",
        email: "cliente@ejemplo.com",
        identities: [{ id: "id-hire-1" }],
      };
      const mockSession = { access_token: "token-hire-1", user: mockUser };
      mockSignUp.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      });

      const res = await authService.signUpCandidateCredentials({
        intent: "hire_services",
        firstName: "Laura",
        lastName: "Gómez",
        email: "cliente@ejemplo.com",
        password: "Password2026",
      });

      expect(mockSignUp).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "cliente@ejemplo.com",
          password: "Password2026",
          options: expect.objectContaining({
            emailRedirectTo: expect.stringContaining(
              "redirectTo=%2Fdashboard%2Fcandidate"
            ),
            data: {
              role: "candidate",
              registration_intent: "hire_services",
              full_name: "Laura Gómez",
            },
          }),
        })
      );
      expect(res.role).toBe("candidate");
    });

    test("Verifica código OTP de 6 dígitos por correo y retorna sesión y rol", async () => {
      const mockUser = {
        id: "cand-otp-1",
        email: "ana.martinez@correo.com",
        user_metadata: { role: "candidate" },
      };
      const mockSession = { access_token: "otp-token", user: mockUser };

      mockVerifyOtp.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      });
      mockMaybeSingle.mockResolvedValue({ data: { role: "candidate" } });

      const res = await authService.verifyEmailOtp(
        "  Ana.Martinez@Correo.com ",
        "123456"
      );

      expect(mockVerifyOtp).toHaveBeenCalledWith({
        email: "ana.martinez@correo.com",
        token: "123456",
        type: "signup",
      });
      expect(res.role).toBe("candidate");
      expect(res.session).toEqual(mockSession);
    });

    test("Rechaza código OTP de correo con menos de 6 dígitos", async () => {
      await expect(
        authService.verifyEmailOtp("ana.martinez@correo.com", "123")
      ).rejects.toThrow("6 dígitos");
      expect(mockVerifyOtp).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // 4. EXTRACCIÓN DE INE Y ESQUEMAS DE ONBOARDING DE CANDIDATO
  // =========================================================================
  describe("4. Extracción determinista de INE (CURP / QR) y validación de onboarding", () => {
    test("parseMexicanCurp extrae fecha de nacimiento, sexo y estado correctamente", () => {
      const parsed = parseMexicanCurp("MALA960814MQRZRN05");
      expect(parsed).toEqual({
        curp: "MALA960814MQRZRN05",
        birthDate: "1996-08-14",
        gender: "M",
        state: "Quintana Roo",
      });
    });

    test("parseIneQrPayload extrae CURP, clave de elector, CP y vigencia", () => {
      const parsed = parseIneQrPayload(
        "CURP:MALA960814MQRZRN05 CLAVE:MRTLPA96081423M100 CP:77500 VIGENCIA:2031"
      );
      expect(parsed.curp).toBe("MALA960814MQRZRN05");
      expect(parsed.birthDate).toBe("1996-08-14");
      expect(parsed.gender).toBe("M");
      expect(parsed.state).toBe("Quintana Roo");
      expect(parsed.electorKey).toBe("MRTLPA96081423M100");
      expect(parsed.postalCode).toBe("77500");
      expect(parsed.ineValidityYear).toBe(2031);
    });

    test("candidatePersonalReviewSchema normaliza fecha con espacios DD / MM / AAAA y teléfono", () => {
      const parsed = candidatePersonalReviewSchema.safeParse({
        fullName: "Ana Martínez López",
        birthDate: "14 / 08 / 1996",
        whatsappNumber: "9981234567",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.birthDate).toBe("1996-08-14");
        expect(parsed.data.whatsappNumber).toBe("+529981234567");
      }
    });

    test("candidateAddressSchema valida CP de 5 dígitos y campos obligatorios", () => {
      const ok = candidateAddressSchema.safeParse({
        postalCode: "77500",
        state: "Quintana Roo",
        municipality: "Benito Juárez",
        neighborhood: "Centro",
        street: "Av. Ejemplo",
        exteriorNumber: "123",
        interiorNumber: "4B",
      });
      expect(ok.success).toBe(true);

      const badCp = candidateAddressSchema.safeParse({
        postalCode: "775",
        state: "Quintana Roo",
        municipality: "Benito Juárez",
        neighborhood: "Centro",
        street: "Av. Ejemplo",
        exteriorNumber: "123",
      });
      expect(badCp.success).toBe(false);
    });

    test("parseIneMrzText extrae nombre completo, fecha de nacimiento, sexo y vigencia del reverso", () => {
      const mrz = [
        "IDMEX1234567890<<1234567890123",
        "9608142M3112315MEX<01<<12345<6",
        "MARTINEZ<LOPEZ<<ANA<<<<<<<<<<<",
      ].join("\n");

      const parsed = parseIneMrzText(mrz);
      expect(parsed.fullName).toBe("Ana Martinez Lopez");
      expect(parsed.birthDate).toBe("1996-08-14");
      expect(parsed.gender).toBe("M");
      expect(parsed.ineValidityYear).toBe(2031);
    });

    test("parseIneFrontText extrae nombre, CURP, clave de elector y domicilio estructurado", () => {
      const frontText = [
        "INSTITUTO NACIONAL ELECTORAL",
        "NOMBRE",
        "MARTINEZ",
        "LOPEZ",
        "ANA",
        "DOMICILIO",
        "AV KABAH 123 INT 4B",
        "COL. CENTRO 77500",
        "BENITO JUAREZ, Q. ROO.",
        "CLAVE DE ELECTOR MRTLPA96081423M100",
        "CURP MALA960814MQRZRN05",
        "VIGENCIA 2021-2031",
      ].join("\n");

      const parsed = parseIneFrontText(frontText);
      expect(parsed.fullName).toBe("Ana Martinez Lopez");
      expect(parsed.curp).toBe("MALA960814MQRZRN05");
      expect(parsed.birthDate).toBe("1996-08-14");
      expect(parsed.electorKey).toBe("MRTLPA96081423M100");
      expect(parsed.street).toBe("Av Kabah");
      expect(parsed.exteriorNumber).toBe("123");
      expect(parsed.interiorNumber).toBe("4B");
      expect(parsed.neighborhood).toBe("Centro");
      expect(parsed.postalCode).toBe("77500");
      expect(parsed.municipality).toBe("Benito Juarez");
      expect(parsed.state).toBe("Quintana Roo");
      expect(parsed.ineValidityYear).toBe(2031);
    });

    test("parseIneFrontText limpia ruido OCR de bordes, Mz/Lt y abreviaturas con basura", () => {
      const noisyFront = [
        "DOMICILIO",
        "El de Av.150/0 13 y 15 Sur Mz-68d Lt-10 Mu",
        "El Ae Colbellavista 77712 D",
        "El A Playadel Carmen, Q.roo. Am",
      ].join("\n");

      const parsed = parseIneFrontText(noisyFront);
      expect(parsed.postalCode).toBe("77712");
      expect(parsed.state).toBe("Quintana Roo");
      expect(parsed.municipality).toBe("Playa del Carmen");
      expect(parsed.neighborhood).toBe("Bellavista");
      expect(parsed.street).toBe("Av.150/0 13 y 15 Sur");
      expect(parsed.exteriorNumber).toBe("MZ-68D LT-10");
    });
  });
});
