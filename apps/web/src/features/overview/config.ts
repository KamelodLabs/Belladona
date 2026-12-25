// The one switch between local mode and the Go backend. Set NEXT_PUBLIC_GALEEUZ_API
// to its origin and both the repository and the agent turns go over HTTP.
export const apiBase = process.env.NEXT_PUBLIC_GALEEUZ_API ?? "";

/**
 * Sample sign-in codes exist only in a build flagged as a demo, and never next
 * to a real backend. Anything else than "1" is off.
 */
export const demoMode = () =>
  process.env.NEXT_PUBLIC_GALEEUZ_DEMO === "1" && !apiBase;

/** Set NEXT_PUBLIC_GALEEUZ_DELAY (ms) to see the pending states of local mode. */
export function localDelay() {
  const ms = Number(process.env.NEXT_PUBLIC_GALEEUZ_DELAY);
  return ms > 0
    ? new Promise<void>((resolve) => setTimeout(resolve, ms))
    : Promise.resolve();
}

/**
 * The server answered 401: leave for sign-in with a full load, so nothing of
 * the session stays in memory. The access pages and the guest portal stay put.
 */
export function sessionEnded() {
  if (typeof window === "undefined") return;
  const { pathname, search } = location;
  if (/^\/(login|verify|signup|invite|p)(\/|$)/.test(pathname)) return;
  // A full load on purpose.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  location.assign("/login?next=" + encodeURIComponent(pathname + search));
}
