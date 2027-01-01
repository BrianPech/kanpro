import type { NextConfig } from "next";
import createMDX from "@next/mdx";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  reactCompiler: true,
  serverExternalPackages: ["tesseract.js"],
  allowedDevOrigins: [
    "127.0.0.1",
    "localhost",
    "192.168.1.91",
    "192.168.1.91:3000",
    "192.168.1.137",
    "192.168.1.137:3000",
    "*.local",
    "*.trycloudflare.com",
    "*.ngrok-free.dev",
    "*.ngrok-free.app",
  ],
  onDemandEntries: {
    maxInactiveAge: 20 * 1000,
    pagesBufferLength: 3,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
    preloadEntriesOnStart: false,
    turbopackFileSystemCacheForDev: false,
    optimizePackageImports: [
      "@hugeicons/react",
      "@hugeicons/core-free-icons",
      "@base-ui/react",
      "@shadcn/react",
      "date-fns",
      "recharts",
    ],
    webpackMemoryOptimizations: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "*.trycloudflare.com",
      },
      {
        protocol: "https",
        hostname: "*.ngrok-free.dev",
      },
      {
        protocol: "https",
        hostname: "*.ngrok-free.app",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "http",
        hostname: "192.168.1.91",
      },
      {
        protocol: "http",
        hostname: "192.168.1.137",
      },
    ],
  },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    const localSupabase =
      process.env.LOCAL_SUPABASE_UPSTREAM || "http://127.0.0.1:55321";
    return [
      {
        source: "/_supabase/:path*",
        destination: `${localSupabase}/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm", "remark-frontmatter"],
    rehypePlugins: [],
  },
});

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(withMDX(nextConfig));
