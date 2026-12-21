import { redirect } from "next/navigation";

export default function CandidateSavedRedirectPage() {
  redirect("/dashboard/candidate/profile/saved");
}
