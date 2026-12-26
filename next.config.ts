import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Next only trusts `localhost` in development. Without this, opening the app
  // at 127.0.0.1 blocks its scripts, so sign-in and /preview never start.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
