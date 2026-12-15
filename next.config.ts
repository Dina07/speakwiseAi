import type { NextConfig } from "next";

/*
 * NEXT_PUBLIC_STATIC_EXPORT=1 (set by `npm run build:pages`) produces a static
 * site for GitHub Pages. `pageExtensions: ["tsx"]` leaves out the server-only
 * API route (app/api/coach/route.ts), which a static site cannot run.
 */
const staticSite = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";
const basePath = process.env.PAGES_BASE_PATH ?? "/speakwiseAi";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(staticSite
    ? {
        output: "export",
        distDir: ".next-pages",
        basePath,
        trailingSlash: true,
        pageExtensions: ["tsx"],
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
