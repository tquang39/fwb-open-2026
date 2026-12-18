export function formatOffsetTime(startTime: string, offsetMin: number): string {
  const parts = startTime.split(':');
  const baseHours = Number.parseInt(parts[0] ?? '8', 10);
  const baseMinutes = Number.parseInt(parts[1] ?? '0', 10);
  const safeStartMin =
    (Number.isFinite(baseHours) ? baseHours : 8) * 60 +
    (Number.isFinite(baseMinutes) ? baseMinutes : 0);
  const total = (safeStartMin + offsetMin + 24 * 60) % (24 * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatMatchTimeRange(
  startTime: string,
  offsetStartMin: number,
  offsetEndMin: number
): string {
  return `${formatOffsetTime(startTime, offsetStartMin)}–${formatOffsetTime(startTime, offsetEndMin)}`;
}
