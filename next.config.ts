import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Bound build workers for development laptops and small CI runners.
  experimental: { cpus: 1 },
  // Self-contained server bundle (.next/standalone) so the Docker image needs no node_modules.
  output: "standalone",
};

export default nextConfig;
