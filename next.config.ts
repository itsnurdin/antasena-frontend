import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Bound build workers for development laptops and small CI runners.
  experimental: { cpus: 1 },
  // Self-contained server bundle (.next/standalone) so the Docker image needs no node_modules.
  output: "standalone",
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
