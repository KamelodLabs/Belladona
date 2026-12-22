// The one switch between local mode and the Go backend. Set NEXT_PUBLIC_GALEEUZ_API
// to its origin and both the repository and the agent turns go over HTTP.
export const apiBase = process.env.NEXT_PUBLIC_GALEEUZ_API ?? "";
