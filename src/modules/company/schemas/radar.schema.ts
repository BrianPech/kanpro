import { z } from "zod";

export const inviteCandidateToVacancySchema = z.object({
  candidateId: z.string().uuid("Identificadores de candidato y vacante inválidos."),
  vacancyId: z.string().uuid("Identificadores de candidato y vacante inválidos."),
});

export type InviteCandidateToVacancyInput = z.infer<
  typeof inviteCandidateToVacancySchema
>;
