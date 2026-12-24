// The one switch between local mode and the Go backend. Set NEXT_PUBLIC_GALEEUZ_API
// to its origin and both the repository and the agent turns go over HTTP.
export const apiBase = process.env.NEXT_PUBLIC_GALEEUZ_API ?? "";

/**
 * Sample sign-in codes exist only in a build flagged as a demo, and never next
 * to a real backend. Anything else than "1" is off.
 */
export const demoMode = () =>
  process.env.NEXT_PUBLIC_GALEEUZ_DEMO === "1" && !apiBase;
