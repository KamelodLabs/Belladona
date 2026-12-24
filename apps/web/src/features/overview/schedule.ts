export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const formatters = new Map<string, Intl.DateTimeFormat>();
export function wall(ms: number, zone: string) {
  let fmt = formatters.get(zone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      dateStyle: "short",
      timeStyle: "short",
      hourCycle: "h23",
    });
    formatters.set(zone, fmt);
  }
  return fmt.format(ms).replace(" ", "T");
}

// Match both offsets at a daylight-saving transition. A gap has no instant.
export function instants(date: string, zone: string) {
  const nominal = Date.parse(date + "Z");
  if (!Number.isFinite(nominal)) return [];
  const times = new Set<number>();
  for (const delta of [-86400000, 0, 86400000]) {
    const probe = nominal + delta;
    const candidate = nominal + probe - Date.parse(wall(probe, zone) + "Z");
    if (wall(candidate, zone) === date) times.add(candidate);
  }
  return [...times].sort((a, b) => a - b);
}
