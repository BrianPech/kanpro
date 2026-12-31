import * as React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cleanCityName } from "@/lib/formatters";
import {
  searchCandidateVacancies,
  type VacancyItem,
} from "@/modules/candidate/services/candidate-dashboard";
import {
  CandidateSearchView,
  type CandidateSearchInitialState,
} from "@/modules/candidate/components/candidate-search-view";

export const dynamic = "force-dynamic";

interface DiscoveryPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string {
  const val = params[key];
  return typeof val === "string" ? val.trim() : "";
}

export default async function CandidateDiscoveryPage({
  searchParams,
}: DiscoveryPageProps) {
  const [supabase, params] = await Promise.all([createClient(), searchParams]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const q = getParam(params, "q");
  const location = getParam(params, "location");
  const category = getParam(params, "category");
  const minMonthlySalary = Number(getParam(params, "minSalary")) || 0;
  const employmentType = getParam(params, "employmentType");
  const shiftSchedule = getParam(params, "shiftSchedule");
  const rawSort = getParam(params, "sort");
  const sort: "recent" | "salary_desc" =
    rawSort === "salary_desc" ? "salary_desc" : "recent";
  const view: "list" | "map" =
    getParam(params, "view") === "map" ? "map" : "list";

  const hasInitialSearch = Boolean(
    view === "map" ||
      q ||
      location ||
      category ||
      minMonthlySalary > 0 ||
      employmentType ||
      shiftSchedule
  );

  const [profileRes, savedRes, searchRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("location")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("saved_vacancies")
      .select("vacancy_id")
      .eq("candidate_id", user.id),
    hasInitialSearch
      ? searchCandidateVacancies(supabase, {
          q: q || undefined,
          location: location || undefined,
          category: category || undefined,
          minMonthlySalary: minMonthlySalary > 0 ? minMonthlySalary : undefined,
          employmentType: employmentType || undefined,
          shiftSchedule: shiftSchedule || undefined,
          sort,
        })
      : Promise.resolve({ items: [] as VacancyItem[], totalCount: 0 }),
  ]);

  const defaultCity = cleanCityName(profileRes.data?.location || "") || "Mérida";
  const savedIds = (savedRes.data ?? []).map(
    (row: { vacancy_id: string }) => row.vacancy_id
  );

  const initialState: CandidateSearchInitialState = {
    q,
    location,
    category,
    minMonthlySalary,
    employmentType,
    shiftSchedule,
    sort,
    view,
  };

  return (
    <CandidateSearchView
      defaultCity={defaultCity}
      initialState={initialState}
      initialResults={searchRes.items}
      initialTotal={searchRes.totalCount}
      initialSavedIds={savedIds}
    />
  );
}
