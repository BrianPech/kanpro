import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { normalizeLocale, OPS_LOCALE_COOKIE } from "./config";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(OPS_LOCALE_COOKIE)?.value);
  const messages = (await import(`./messages/${locale}.json`)).default;

  return {
    locale,
    messages,
  };
});
