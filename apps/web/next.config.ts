import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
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
