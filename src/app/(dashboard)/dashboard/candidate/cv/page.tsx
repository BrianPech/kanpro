import { redirect } from "next/navigation";

export default function CandidateCvRedirectPage() {
  redirect("/dashboard/candidate/profile/cv");
}
