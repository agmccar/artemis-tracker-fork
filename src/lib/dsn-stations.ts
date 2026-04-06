/** DSN complex id from feed or schedule (`gdscc` / `mdscc` / `cdscc`). */
export function dsnStationFlag(stationId: string): string {
  switch (stationId.toLowerCase()) {
    case "gdscc":
      return "🇺🇸";
    case "mdscc":
      return "🇪🇸";
    case "cdscc":
      return "🇦🇺";
    default:
      return "";
  }
}
