import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/**
 * The signup pages load Stripe.js. Only its documented origins are admitted
 * (docs.stripe.com/security/guide). The app navigates without reloading, so the
 * policy stays on for the screens reached from signup and must let them work.
 */
function signupPolicy(development: boolean) {
  const stripe = "https://js.stripe.com https://*.js.stripe.com";
  const api = process.env.NEXT_PUBLIC_GALEEUZ_API ?? "";
  return [
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${development ? "'unsafe-eval' " : ""}${stripe}`,
    `frame-src 'self' blob: ${stripe} https://hooks.stripe.com`,
    `connect-src 'self' blob: data: https://api.stripe.com ${api}`.trim(),
    "worker-src 'self' blob:",
    "object-src 'none'",
  ].join("; ");
}

const nextConfig = (phase: string): NextConfig => ({
  // Checks build elsewhere so they never overwrite a running server's output.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  agentRules: false,
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/signup/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: signupPolicy(phase === PHASE_DEVELOPMENT_SERVER),
          },
        ],
      },
    ];
  },
  // `page.dev.tsx` routes exist only under `next dev`, never in a build.
  pageExtensions:
    phase === PHASE_DEVELOPMENT_SERVER
      ? ["dev.tsx", "tsx", "ts"]
      : ["tsx", "ts"],
});

export default nextConfig;
