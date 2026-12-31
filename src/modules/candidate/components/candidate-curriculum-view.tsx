"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Briefcase01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  File01Icon,
  Loading03Icon,
  PencilEdit02Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import { navigateBackWithFallback } from "../lib/navigation";
import {
  type EducationItem,
  type ExperienceItem,
} from "../schemas/candidate.schema";
import {
  candidateProfileService,
  type CandidateProfileData,
} from "../services/candidate-profile";

type CurriculumSection =
  | "presentation"
  | "experience"
  | "education"
  | "skills"
  | "languages";

type SheetMode =
  | { type: "presentation" }
  | { type: "experienceList" }
  | { type: "experienceForm"; index: number | null }
  | { type: "educationList" }
  | { type: "educationForm"; index: number | null }
  | { type: "skills" }
  | { type: "languageList" }
  | { type: "languageForm"; index: number | null }
  | null;

interface LanguageEntry {
  language: string;
  level: string;
}

function asArray<T>(raw: unknown): T[] {
  return Array.isArray(raw) ? (raw as T[]) : [];
}

const INPUT_CLASS =
  "h-[56px] w-full rounded-[8px] border border-input bg-background px-4 text-[14px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring";

const TEXTAREA_CLASS =
  "w-full rounded-[8px] border border-input bg-background p-4 text-[14px] leading-[22px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring";

export function CandidateCurriculumView() {
  const router = useRouter();
  const [userId, setUserId] = React.useState<string | null>(null);
  const [profile, setProfile] = React.useState<CandidateProfileData | null>(
    null
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const [sheetMode, setSheetMode] = React.useState<SheetMode>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Draft fields
  const [draftHeadline, setDraftHeadline] = React.useState("");
  const [draftBio, setDraftBio] = React.useState("");
  const [draftExpRole, setDraftExpRole] = React.useState("");
  const [draftExpCompany, setDraftExpCompany] = React.useState("");
  const [draftExpPeriod, setDraftExpPeriod] = React.useState("");
  const [draftExpDescription, setDraftExpDescription] = React.useState("");
  const [draftEduInstitution, setDraftEduInstitution] = React.useState("");
  const [draftEduDegree, setDraftEduDegree] = React.useState("");
  const [draftEduPeriod, setDraftEduPeriod] = React.useState("");
  const [draftEduDescription, setDraftEduDescription] = React.useState("");
  const [draftSkillsText, setDraftSkillsText] = React.useState("");
  const [draftLanguage, setDraftLanguage] = React.useState("");
  const [draftLangLevel, setDraftLangLevel] = React.useState("");

  React.useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function load() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) return;
        setUserId(user.id);
        const data = await candidateProfileService.getProfile(user.id);
        if (active) setProfile(data);
      } catch (err) {
        console.error("Error loading curriculum:", err);
        toast.error("No pudimos cargar tu currículum");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const experiences = asArray<ExperienceItem>(profile?.experience);
  const educations = asArray<EducationItem>(profile?.education);
  const skills = profile?.skills ?? [];
  const languages = asArray<LanguageEntry>(profile?.languages);

  const openSection = (section: CurriculumSection) => {
    setFormError(null);
    if (section === "presentation") {
      setDraftHeadline(profile?.headline || "");
      setDraftBio(profile?.experience_summary || "");
      setSheetMode({ type: "presentation" });
      return;
    }
    if (section === "experience") {
      setSheetMode({ type: "experienceList" });
      return;
    }
    if (section === "education") {
      setSheetMode({ type: "educationList" });
      return;
    }
    if (section === "skills") {
      setDraftSkillsText(skills.join(", "));
      setSheetMode({ type: "skills" });
      return;
    }
    setSheetMode({ type: "languageList" });
  };

  const openExperienceForm = (index: number | null) => {
    const entry = index !== null ? experiences[index] : undefined;
    setDraftExpRole(entry?.role || "");
    setDraftExpCompany(entry?.company || "");
    setDraftExpPeriod(entry?.period || "");
    setDraftExpDescription(entry?.description || "");
    setFormError(null);
    setSheetMode({ type: "experienceForm", index });
  };

  const openEducationForm = (index: number | null) => {
    const entry = index !== null ? educations[index] : undefined;
    setDraftEduInstitution(entry?.institution || "");
    setDraftEduDegree(entry?.degree || "");
    setDraftEduPeriod(entry?.period || "");
    setDraftEduDescription(entry?.description || "");
    setFormError(null);
    setSheetMode({ type: "educationForm", index });
  };

  const openLanguageForm = (index: number | null) => {
    const entry = index !== null ? languages[index] : undefined;
    setDraftLanguage(entry?.language || "");
    setDraftLangLevel(entry?.level || "");
    setFormError(null);
    setSheetMode({ type: "languageForm", index });
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId || !sheetMode || isSaving) return;

    setFormError(null);

    if (sheetMode.type === "experienceForm") {
      if (!draftExpRole.trim() || !draftExpCompany.trim()) {
        setFormError("Completa al menos el puesto desempeñado y la empresa.");
        return;
      }
    }
    if (sheetMode.type === "educationForm") {
      if (!draftEduInstitution.trim() || !draftEduDegree.trim()) {
        setFormError("Completa al menos la institución y el título o grado.");
        return;
      }
    }
    if (sheetMode.type === "languageForm") {
      if (!draftLanguage.trim()) {
        setFormError("Ingresa el nombre del idioma.");
        return;
      }
    }

    setIsSaving(true);
    try {
      if (sheetMode.type === "presentation") {
        await candidateProfileService.updateProfile(userId, {
          headline: draftHeadline.trim(),
          experience_summary: draftBio.trim(),
        });
      } else if (sheetMode.type === "experienceForm") {
        const entry: ExperienceItem = {
          role: draftExpRole.trim(),
          company: draftExpCompany.trim(),
          period: draftExpPeriod.trim() || "Actualidad",
          description: draftExpDescription.trim(),
        };
        const nextList =
          sheetMode.index !== null
            ? experiences.map((item, idx) =>
                idx === sheetMode.index ? entry : item
              )
            : [entry, ...experiences];
        await candidateProfileService.updateProfile(userId, {
          experience: nextList,
        });
      } else if (sheetMode.type === "educationForm") {
        const entry: EducationItem = {
          institution: draftEduInstitution.trim(),
          degree: draftEduDegree.trim(),
          period: draftEduPeriod.trim() || "Concluido",
          description: draftEduDescription.trim() || undefined,
        };
        const nextList =
          sheetMode.index !== null
            ? educations.map((item, idx) =>
                idx === sheetMode.index ? entry : item
              )
            : [entry, ...educations];
        await candidateProfileService.updateProfile(userId, {
          education: nextList,
        });
      } else if (sheetMode.type === "skills") {
        const parsedSkills = draftSkillsText
          .split(/[,\n]/)
          .map((s) => s.trim())
          .filter(Boolean);
        await candidateProfileService.updateProfile(userId, {
          skills: parsedSkills,
        });
      } else if (sheetMode.type === "languageForm") {
        const entry: LanguageEntry = {
          language: draftLanguage.trim(),
          level: draftLangLevel.trim() || "Básico",
        };
        const nextLangs =
          sheetMode.index !== null
            ? languages.map((item, idx) =>
                idx === sheetMode.index ? entry : item
              )
            : [...languages, entry];
        await candidateProfileService.updateProfile(userId, {
          languages: nextLangs as unknown as CandidateProfileData["languages"],
        });
      }

      const refreshed = await candidateProfileService.getProfile(userId);
      setProfile(refreshed);
      setSheetMode(null);
      toast.success("Currículum actualizado");
    } catch (err) {
      console.error("Error saving curriculum section:", err);
      setFormError("No pudimos guardar los cambios. Intenta de nuevo.");
    } finally {
      setIsSaving(false);
    }
  };

  const rows: ReadonlyArray<{
    id: CurriculumSection;
    title: string;
    subtitle: string;
    icon: typeof UserCircleIcon;
  }> = [
    {
      id: "presentation",
      title: "Presentación",
      subtitle: profile?.headline?.trim() || "Agrega tu puesto o resumen",
      icon: UserCircleIcon,
    },
    {
      id: "experience",
      title: "Experiencia laboral",
      subtitle:
        experiences.length === 0
          ? "Agrega tu experiencia"
          : `${experiences.length} ${
              experiences.length === 1
                ? "experiencia registrada"
                : "experiencias registradas"
            }`,
      icon: Briefcase01Icon,
    },
    {
      id: "education",
      title: "Educación",
      subtitle: educations[0]?.degree || "Agrega tu formación académica",
      icon: File01Icon,
    },
    {
      id: "skills",
      title: "Habilidades",
      subtitle:
        skills.length === 0
          ? "Agrega tus habilidades"
          : skills.length > 2
            ? `${skills.slice(0, 2).join(", ")} y más`
            : skills.join(", "),
      icon: PencilEdit02Icon,
    },
    {
      id: "languages",
      title: "Idiomas",
      subtitle: languages[0]
        ? `${languages[0].language} · ${languages[0].level}`
        : "Agrega tus idiomas",
      icon: File01Icon,
    },
  ];

  const getSheetTitle = (): string => {
    if (!sheetMode) return "";
    switch (sheetMode.type) {
      case "presentation":
        return "Presentación profesional";
      case "experienceList":
        return "Experiencia laboral";
      case "experienceForm":
        return sheetMode.index !== null
          ? "Editar experiencia"
          : "Añadir experiencia";
      case "educationList":
        return "Educación";
      case "educationForm":
        return sheetMode.index !== null
          ? "Editar educación"
          : "Añadir estudios";
      case "skills":
        return "Habilidades";
      case "languageList":
        return "Idiomas";
      case "languageForm":
        return sheetMode.index !== null ? "Editar idioma" : "Añadir idioma";
    }
  };

  const getSubmitLabel = (): string => {
    if (!sheetMode) return "Guardar";
    if (isSaving) return "Guardando…";
    switch (sheetMode.type) {
      case "presentation":
        return "Guardar presentación";
      case "experienceForm":
      case "educationForm":
      case "languageForm":
        return sheetMode.index !== null
          ? "Guardar cambios"
          : "Guardar registro";
      case "skills":
        return "Guardar habilidades";
      default:
        return "Guardar";
    }
  };

  const isFormSheet =
    sheetMode !== null &&
    sheetMode.type !== "experienceList" &&
    sheetMode.type !== "educationList" &&
    sheetMode.type !== "languageList";

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-6 pb-8">
      <header className="sticky top-0 z-20 -mx-4 -mt-3 px-4 pt-3 pb-2 bg-background/95 backdrop-blur-md md:static md:mx-0 md:mt-0 md:p-0 md:bg-transparent flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateBackWithFallback(router)}
            aria-label="Volver"
            className="-ml-2 inline-flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
          <h1 className="text-[28px] font-bold leading-[39px] text-foreground">
            Mi currículum
          </h1>
        </div>
        <p className="text-[16px] font-normal leading-[22px] text-muted-foreground">
          Tu trayectoria profesional, en un solo lugar.
        </p>
      </header>

      {isLoading ? (
        <div aria-busy="true" className="flex flex-col gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[72px] w-full rounded-[8px]" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {rows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => openSection(row.id)}
              className="group flex min-h-[76px] w-full cursor-pointer items-center gap-4 py-4 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={row.icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-muted-foreground"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-[14px] font-semibold leading-[19px] text-foreground">
                  {row.title}
                </p>
                <p className="truncate text-[12px] font-medium leading-[17px] text-muted-foreground">
                  {row.subtitle}
                </p>
              </div>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
              />
            </button>
          ))}
        </div>
      )}

      {/* Drawers contextuales de Currículum (Figma 365:4866–365:5257) */}
      <Sheet
        open={sheetMode !== null}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setFormError(null);
            setSheetMode(null);
          }
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto flex w-full max-w-[460px] max-h-[calc(100dvh-64px)] flex-col gap-4 rounded-t-[24px] border-t border-border bg-background px-6 pt-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] shadow-xl"
        >
          <div className="flex h-[48px] shrink-0 items-center justify-between gap-2">
            <SheetTitle className="text-[20px] font-semibold leading-[28px] text-foreground">
              {getSheetTitle()}
            </SheetTitle>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label="Cerrar"
                  className="-mr-2 inline-flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              }
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={24}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </SheetClose>
          </div>

          {/* Lista: Experiencia laboral (365:4902) */}
          {sheetMode?.type === "experienceList" && (
            <>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
                <p className="text-[14px] leading-[19px] text-muted-foreground">
                  {experiences.length > 0
                    ? "Selecciona un registro para editarlo."
                    : "Aún no tienes experiencias registradas."}
                </p>
                {experiences.length > 0 && (
                  <div className="flex flex-col divide-y divide-border">
                    {experiences.map((exp, idx) => (
                      <button
                        key={`${exp.role}-${exp.company}-${idx}`}
                        type="button"
                        onClick={() => openExperienceForm(idx)}
                        className="group flex min-h-[64px] w-full cursor-pointer items-center gap-4 py-3 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <HugeiconsIcon
                          icon={Briefcase01Icon}
                          size={20}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-muted-foreground"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className="truncate text-[14px] font-semibold leading-[19px] text-foreground">
                            {exp.role}
                          </p>
                          <p className="truncate text-[12px] font-medium leading-[17px] text-muted-foreground">
                            {[exp.company, exp.period]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          size={20}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-muted-foreground group-hover:text-foreground"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openExperienceForm(null)}
                className="inline-flex min-h-[56px] w-full shrink-0 cursor-pointer items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={Add01Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Añadir experiencia</span>
              </button>
            </>
          )}

          {/* Lista: Educación (365:5049) */}
          {sheetMode?.type === "educationList" && (
            <>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
                <p className="text-[14px] leading-[19px] text-muted-foreground">
                  {educations.length > 0
                    ? "Selecciona un registro para editarlo."
                    : "Aún no tienes estudios registrados."}
                </p>
                {educations.length > 0 && (
                  <div className="flex flex-col divide-y divide-border">
                    {educations.map((edu, idx) => (
                      <button
                        key={`${edu.degree}-${edu.institution}-${idx}`}
                        type="button"
                        onClick={() => openEducationForm(idx)}
                        className="group flex min-h-[64px] w-full cursor-pointer items-center gap-4 py-3 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <HugeiconsIcon
                          icon={File01Icon}
                          size={20}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-muted-foreground"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className="truncate text-[14px] font-semibold leading-[19px] text-foreground">
                            {edu.degree}
                          </p>
                          <p className="truncate text-[12px] font-medium leading-[17px] text-muted-foreground">
                            {edu.institution}
                          </p>
                        </div>
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          size={20}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-muted-foreground group-hover:text-foreground"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openEducationForm(null)}
                className="inline-flex min-h-[56px] w-full shrink-0 cursor-pointer items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={Add01Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Añadir estudios</span>
              </button>
            </>
          )}

          {/* Lista: Idiomas (365:5196) */}
          {sheetMode?.type === "languageList" && (
            <>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
                <p className="text-[14px] leading-[19px] text-muted-foreground">
                  {languages.length > 0
                    ? "Selecciona un registro para editarlo."
                    : "Aún no tienes idiomas registrados."}
                </p>
                {languages.length > 0 && (
                  <div className="flex flex-col divide-y divide-border">
                    {languages.map((lang, idx) => (
                      <button
                        key={`${lang.language}-${idx}`}
                        type="button"
                        onClick={() => openLanguageForm(idx)}
                        className="group flex min-h-[64px] w-full cursor-pointer items-center gap-4 py-3 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <HugeiconsIcon
                          icon={File01Icon}
                          size={20}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-muted-foreground"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className="truncate text-[14px] font-semibold leading-[19px] text-foreground">
                            {lang.language}
                          </p>
                          <p className="truncate text-[12px] font-medium leading-[17px] text-muted-foreground">
                            {lang.level}
                          </p>
                        </div>
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          size={20}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-muted-foreground group-hover:text-foreground"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openLanguageForm(null)}
                className="inline-flex min-h-[56px] w-full shrink-0 cursor-pointer items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={Add01Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Añadir idioma</span>
              </button>
            </>
          )}

          {/* Formularios: Presentación (365:4866), Experiencia (365:4963/5006), Educación (365:5110/5153), Habilidades, Idiomas (365:5257) */}
          {isFormSheet && (
            <form
              onSubmit={handleSave}
              className="flex min-h-0 flex-1 flex-col gap-4"
            >
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-0.5">
                {sheetMode.type === "presentation" && (
                  <>
                    <p className="text-[14px] leading-[19px] text-muted-foreground">
                      Resume tu trayectoria y tus fortalezas.
                    </p>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Título profesional
                      <input
                        type="text"
                        value={draftHeadline}
                        onChange={(e) => setDraftHeadline(e.target.value)}
                        placeholder="Auxiliar administrativa"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Resumen profesional
                      <textarea
                        rows={5}
                        value={draftBio}
                        onChange={(e) => setDraftBio(e.target.value)}
                        placeholder="Describe tu experiencia y tus fortalezas."
                        className={TEXTAREA_CLASS}
                      />
                    </label>
                    <p className="text-[14px] leading-[19px] text-muted-foreground">
                      Describe tu perfil actual. El puesto que buscas se
                      configura en Preferencias.
                    </p>
                  </>
                )}

                {sheetMode.type === "experienceForm" && (
                  <>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Puesto desempeñado
                      <input
                        type="text"
                        value={draftExpRole}
                        onChange={(e) => setDraftExpRole(e.target.value)}
                        placeholder="Asistente administrativa"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Empresa
                      <input
                        type="text"
                        value={draftExpCompany}
                        onChange={(e) => setDraftExpCompany(e.target.value)}
                        placeholder="Servicios del Caribe"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Periodo
                      <input
                        type="text"
                        value={draftExpPeriod}
                        onChange={(e) => setDraftExpPeriod(e.target.value)}
                        placeholder="2023 – Actualidad"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Funciones y logros
                      <textarea
                        rows={4}
                        value={draftExpDescription}
                        onChange={(e) => setDraftExpDescription(e.target.value)}
                        placeholder="Organización de expedientes y apoyo al equipo administrativo."
                        className={TEXTAREA_CLASS}
                      />
                    </label>
                    <p className="text-[14px] leading-[19px] text-muted-foreground">
                      Revisa los datos antes de guardar.
                    </p>
                  </>
                )}

                {sheetMode.type === "educationForm" && (
                  <>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Institución
                      <input
                        type="text"
                        value={draftEduInstitution}
                        onChange={(e) => setDraftEduInstitution(e.target.value)}
                        placeholder="Instituto Tecnológico de Cancún"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Título o grado
                      <input
                        type="text"
                        value={draftEduDegree}
                        onChange={(e) => setDraftEduDegree(e.target.value)}
                        placeholder="Técnico en administración"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Periodo de estudios
                      <input
                        type="text"
                        value={draftEduPeriod}
                        onChange={(e) => setDraftEduPeriod(e.target.value)}
                        placeholder="2020 – 2023"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Descripción (opcional)
                      <textarea
                        rows={4}
                        value={draftEduDescription}
                        onChange={(e) => setDraftEduDescription(e.target.value)}
                        placeholder="Formación en gestión administrativa y contabilidad básica."
                        className={TEXTAREA_CLASS}
                      />
                    </label>
                    <p className="text-[14px] leading-[19px] text-muted-foreground">
                      Revisa los datos antes de guardar.
                    </p>
                  </>
                )}

                {sheetMode.type === "skills" && (
                  <>
                    <p className="text-[14px] leading-[19px] text-muted-foreground">
                      Incluye las habilidades que respaldan tu experiencia.
                    </p>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Habilidades y aptitudes
                      <textarea
                        rows={5}
                        value={draftSkillsText}
                        onChange={(e) => setDraftSkillsText(e.target.value)}
                        placeholder="Atención al cliente, Excel, organización documental"
                        className={TEXTAREA_CLASS}
                      />
                    </label>
                    <p className="text-[14px] leading-[19px] text-muted-foreground">
                      Separa las habilidades con comas o escribe una por línea.
                    </p>
                  </>
                )}

                {sheetMode.type === "languageForm" && (
                  <>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Idioma
                      <input
                        type="text"
                        value={draftLanguage}
                        onChange={(e) => setDraftLanguage(e.target.value)}
                        placeholder="Español"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-[12px] font-medium leading-[17px] text-foreground">
                      Nivel
                      <input
                        type="text"
                        value={draftLangLevel}
                        onChange={(e) => setDraftLangLevel(e.target.value)}
                        placeholder="Nativo"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <p className="text-[14px] leading-[19px] text-muted-foreground">
                      Revisa los datos antes de guardar.
                    </p>
                  </>
                )}

                {formError && (
                  <p role="alert" className="text-[14px] text-destructive">
                    {formError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSaving}
                aria-busy={isSaving}
                className="inline-flex min-h-[56px] w-full shrink-0 cursor-pointer items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={isSaving ? Loading03Icon : CheckmarkCircle02Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={isSaving ? "animate-spin" : undefined}
                />
                <span>{getSubmitLabel()}</span>
              </button>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
