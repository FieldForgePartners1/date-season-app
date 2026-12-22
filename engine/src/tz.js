// UTC offset (hours) of an IANA time zone on a given local date, DST included.
export function offsetFor(timeZone, isoDate) {
  const noonUtc = new Date(`${isoDate}T12:00:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(noonUtc).map((p) => [p.type, p.value]),
  );
  const local = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return Math.round((local - noonUtc.getTime()) / 36e5 * 4) / 4;
}

// Prefer the profile's time zone (correct across DST); fall back to a fixed offset.
export const profileOffset = (profile, isoDate) => (profile.timezone ? offsetFor(profile.timezone, isoDate) : profile.utcOffset ?? 0);
