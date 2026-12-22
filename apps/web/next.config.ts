import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
  // Checks build elsewhere so they never overwrite a running server's output.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  agentRules: false,
  devIndicators: false,
  poweredByHeader: false,
  // `page.dev.tsx` routes exist only under `next dev`, never in a build.
  pageExtensions:
    phase === PHASE_DEVELOPMENT_SERVER
      ? ["dev.tsx", "tsx", "ts"]
      : ["tsx", "ts"],
});

export default nextConfig;
