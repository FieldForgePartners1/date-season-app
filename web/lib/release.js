// When does a date's clue open? 9:00 local time on the day of the date (the morning reveal),
// so the surprised partner can't solve the whole season on day one.
import { offsetFor } from '@date-season/engine/tz';

export const RELEASE_HOUR = 9;

export function opensAt(isoDate, timezone) {
  const offset = timezone ? offsetFor(timezone, isoDate) : 0;
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, RELEASE_HOUR - offset, 0));
}

export const isOpen = (isoDate, timezone, now = new Date()) => now >= opensAt(isoDate, timezone);
