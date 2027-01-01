import { getTranslations } from "next-intl/server";

export default async function OpsHomePage() {
  const t = await getTranslations("ops.pages.home");

  return (
    <main className="mx-auto flex w-full flex-1 max-w-5xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("description")}</p>
    </main>
  );
}
