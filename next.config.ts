import type { NextConfig } from "next";
const nextConfig: NextConfig = { poweredByHeader: false, env: { NEXT_PUBLIC_VERCEL_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA || "local" } };
export default nextConfig;
