import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.pages.moderation");
  return { title: t("title") };
}

export default async function OpsModerationPage() {
  const t = await getTranslations("ops.pages.moderation");

  return (
    <main className="mx-auto flex w-full flex-1 max-w-5xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("description")}</p>
    </main>
  );
}
