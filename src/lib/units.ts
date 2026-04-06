/** Statute miles per kilometer (exact: 1 mi = 1.609344 km). */
export const KM_TO_MI = 1 / 1.609344;

export function kmToMi(km: number): number {
  return km * KM_TO_MI;
}

/** Convert km/h to statute mph (same factor as km → mi). */
export function kmhToMph(kmh: number): number {
  return kmh * KM_TO_MI;
}

/** Integer statute miles with locale separators (dashboard-style). */
export function formatMiRoundedFromKm(km: number): string {
  return Math.round(kmToMi(km)).toLocaleString("en-US");
}

/** Fixed-decimal miles from a km telemetry value (TelemetryPanel-style). */
export function formatMiFromKm(
  km: number | undefined | null,
  decimals = 1,
): string {
  if (km === undefined || km === null) return "—";
  const mi = kmToMi(km);
  return mi.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Abbreviated range label in miles (e.g. DSN dish range). */
export function formatRangeMiFromKm(km: number): string {
  const mi = kmToMi(km);
  if (mi >= 1_000_000) return (mi / 1_000_000).toFixed(2) + "M mi";
  if (mi >= 1_000) return (mi / 1_000).toFixed(1) + "k mi";
  return mi.toFixed(0) + " mi";
}
