import type { NextConfig } from "next";

/**
 * The site is a fully static export served by GitHub Pages.
 *
 * `basePath` is read from the environment rather than hardcoded because a GitHub
 * *project* page is served from a subdirectory (https://user.github.io/lodger) while a
 * custom domain is served from the root. Baking "/lodger" into the source would mean a
 * find-and-replace across every asset URL on the day a domain is bought; this way it is
 * one environment variable in the deploy workflow.
 *
 * Set NEXT_PUBLIC_BASE_PATH="" for a custom domain, or leave it unset for local dev.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath || undefined,

  // Emits `/docs/index.html` instead of `/docs.html`. GitHub Pages resolves directory
  // URLs to index.html but will not invent the `.html` suffix, so without this every
  // route but the homepage 404s once deployed.
  trailingSlash: true,

  images: {
    // Next's default image loader needs a running server to resize on demand. A static
    // export has no server, and `next build` fails outright if next/image is used
    // without this. The site uses plain <img> for pixel art anyway (see
    // ARCHITECTURE.md), but this keeps the door open without a build break.
    unoptimized: true,
  },
};

export default nextConfig;
