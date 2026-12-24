import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/**
 * The policy of every page: the app navigates without reloading, so the one a
 * visitor arrived with stays on everywhere, signup included. Outside this origin
 * it admits only what Stripe.js documents (docs.stripe.com/security/guide) and
 * the API.
 */
function contentPolicy(development: boolean) {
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
  // `next dev` is the development flag of the sample codes. A build has them
  // only when NEXT_PUBLIC_GALEEUZ_DEMO=1 is set for it on purpose.
  env:
    phase === PHASE_DEVELOPMENT_SERVER
      ? {
          NEXT_PUBLIC_GALEEUZ_DEMO: process.env.NEXT_PUBLIC_GALEEUZ_DEMO ?? "1",
        }
      : {},
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentPolicy(phase === PHASE_DEVELOPMENT_SERVER),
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
