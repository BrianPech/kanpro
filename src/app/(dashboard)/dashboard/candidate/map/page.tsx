import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { getHiringCompaniesForMap } from "@/modules/candidate/services/nearby-companies";
import { CandidateMapView } from "@/modules/candidate/components/map/candidate-map-view";

export const dynamic = "force-dynamic";

export default async function CandidateMapPage() {
  const supabase = await createClient();
  const initialData = await getHiringCompaniesForMap(supabase);

  return <CandidateMapView initialData={initialData} />;
}
