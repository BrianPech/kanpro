import type { MetadataRoute } from "next";
import { getSiteUrl, isIndexingEnabled } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  if (!isIndexingEnabled()) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard/",
        "/api/",
        "/login",
        "/register/",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
        "/onboarding",
        "/invite/",
        "/checkin",
        "/inbox",
      ],
    },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
