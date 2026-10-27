import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Self-contained server bundle (.next/standalone) so the Docker image needs no node_modules.
  output: "standalone",
};

export default nextConfig;
