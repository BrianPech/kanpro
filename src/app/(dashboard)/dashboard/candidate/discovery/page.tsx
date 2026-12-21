import { redirect } from "next/navigation";

interface DiscoveryPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CandidateDiscoveryRedirectPage({
  searchParams,
}: DiscoveryPageProps) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.trim()) {
      qs.set(key, value);
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  redirect(`/dashboard/candidate${suffix}`);
}
