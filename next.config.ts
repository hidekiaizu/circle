import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Next only trusts `localhost` in development. Without this, opening the app
  // at 127.0.0.1 blocks its scripts, so sign-in and /preview never start.
  allowedDevOrigins: ["127.0.0.1"],
  // Its badge would cover the map's controls. Errors still show without it.
  devIndicators: false,
};

export default nextConfig;
