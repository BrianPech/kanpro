import { afterEach, describe, expect, it } from "vitest";
import { getSiteUrl, isIndexingEnabled, serializeJsonLd } from "@/lib/seo";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import manifest from "@/app/manifest";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("SEO utilities & Next.js metadata routes", () => {
  it("resolves site URL from env vars in priority order without trailing slash", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;
    expect(getSiteUrl()).toBe("https://kanpro.mx");

    process.env.VERCEL_URL = "kanpro-preview-123.vercel.app";
    expect(getSiteUrl()).toBe("https://kanpro-preview-123.vercel.app");

    process.env.VERCEL_PROJECT_PRODUCTION_URL = "kanpro.vercel.app";
    expect(getSiteUrl()).toBe("https://kanpro.vercel.app");

    process.env.NEXT_PUBLIC_SITE_URL = "https://www.kanpro.mx///";
    expect(getSiteUrl()).toBe("https://www.kanpro.mx");
  });

  it("blocks indexing unless explicitly enabled on a non-temporary domain", () => {
    delete process.env.NEXT_PUBLIC_ALLOW_INDEXING;
    process.env.NEXT_PUBLIC_SITE_URL = "https://kanpro.mx";
    expect(isIndexingEnabled()).toBe(false);

    process.env.NEXT_PUBLIC_ALLOW_INDEXING = "true";
    process.env.NEXT_PUBLIC_SITE_URL = "https://kanpro.vercel.app";
    expect(isIndexingEnabled()).toBe(false);

    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    expect(isIndexingEnabled()).toBe(false);

    process.env.NEXT_PUBLIC_SITE_URL = "https://kanpro.mx";
    expect(isIndexingEnabled()).toBe(true);
  });

  it("escapes < characters in JSON-LD to prevent script injection", () => {
    const serialized = serializeJsonLd({
      "@context": "https://schema.org",
      name: "Test </script><script>alert(1)</script>",
    });
    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script>");
  });

  it("returns Disallow: / from robots() when indexing is disabled and granular rules when enabled", () => {
    delete process.env.NEXT_PUBLIC_ALLOW_INDEXING;
    expect(robots()).toEqual({
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    });

    process.env.NEXT_PUBLIC_ALLOW_INDEXING = "true";
    process.env.NEXT_PUBLIC_SITE_URL = "https://kanpro.mx";
    const enabled = robots();
    expect(enabled.sitemap).toBe("https://kanpro.mx/sitemap.xml");
    expect(enabled.rules).toMatchObject({
      userAgent: "*",
      allow: "/",
    });
    expect(
      !Array.isArray(enabled.rules) ? enabled.rules.disallow : [],
    ).toContain("/dashboard/");
  });

  it("generates sitemap with core public pages and MDX help articles", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://kanpro.mx";
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain("https://kanpro.mx");
    expect(urls).toContain("https://kanpro.mx/contact");
    expect(urls).toContain("https://kanpro.mx/privacy");
    expect(urls).toContain("https://kanpro.mx/terms");
    expect(urls.some((u) => u.startsWith("https://kanpro.mx/help/empresas/"))).toBe(true);
    expect(urls.some((u) => u.startsWith("https://kanpro.mx/help/candidatos/"))).toBe(true);
  });

  it("returns valid web manifest metadata", () => {
    const m = manifest();
    expect(m.short_name).toBe("K'anPro");
    expect(m.start_url).toBe("/");
    expect(m.lang).toBe("es-MX");
  });
});
