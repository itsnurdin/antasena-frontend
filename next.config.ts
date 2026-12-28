import type { NextConfig } from "next";
import { buildWorkers } from "./src/lib/runner-config";
import { devApiRewrites, localApiRewrites } from "./src/lib/dev-proxy";
import { buildSecurityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
	// The development badge would cover the namespace switch at the bottom of the menu.
	devIndicators: false,
  reactStrictMode: true,
  // Bound build workers for development laptops and small CI runners.
  experimental: {
    cpus: buildWorkers(process.env.ANTASENA_BUILD_CPUS),
    // Only the local /api rewrites below use this (the release has none): a self-hosted model on a
    // laptop CPU can answer after Next's 30 s default proxy timeout. The BFF still bounds it.
    proxyTimeout: 190_000,
  },
  // Self-contained server bundle (.next/standalone) so the Docker image needs no node_modules.
  output: "standalone",
  // Nothing uses next/image, so the optimizer is off (GET /_next/image = 404). The cache size must be 0 too:
  // Next sets up the disk cache before it looks at `unoptimized`, and on the read-only root of the pod that
  // logs an unhandled ENOENT for /app/.next/cache on every call.
  images: { unoptimized: true, maximumDiskCacheSize: 0 },
  // Local development only: forward /api to the backend so the browser stays on one origin.
  async rewrites() {
    if (process.env.ANTASENA_LOCAL_API_PROXY) {
      return localApiRewrites(process.env.ANTASENA_LOCAL_API_PROXY);
    }
    return devApiRewrites(
      process.env.ANTASENA_DEV_API_PROXY,
      process.env.NODE_ENV !== "production",
    );
  },
  // Security headers come from the app (decision D-OPEN-16), not from an Ingress snippet.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: buildSecurityHeaders({
          apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "").trim(),
          dev: process.env.NODE_ENV !== "production",
        }),
      },
    ];
  },
};

export default nextConfig;
