// Major US holidays a date might land on. Places close, book up or change hours on these, so the
// calendar flags them (we never silently skip them: some couples want a Valentine's date).
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const nth = (y, m, wd, n) => { const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); return iso(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7); };
const last = (y, m, wd) => { const days = new Date(Date.UTC(y, m, 0)).getUTCDate(); const ld = new Date(Date.UTC(y, m - 1, days)).getUTCDay(); return iso(y, m, days - ((ld - wd + 7) % 7)); };
function easter(y) { // Anonymous Gregorian algorithm
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(y, month, day);
}
const cache = new Map();
export function holidaysFor(y) {
  if (cache.has(y)) return cache.get(y);
  const map = new Map([
    [iso(y, 1, 1), 'New Year’s Day'], [iso(y, 2, 14), 'Valentine’s Day'], [easter(y), 'Easter'],
    [nth(y, 5, 0, 2), 'Mother’s Day'], [last(y, 5, 1), 'Memorial Day'], [nth(y, 6, 0, 3), 'Father’s Day'],
    [iso(y, 7, 4), 'Independence Day'], [nth(y, 9, 1, 1), 'Labor Day'], [iso(y, 10, 31), 'Halloween'],
    [nth(y, 11, 4, 4), 'Thanksgiving'], [iso(y, 12, 24), 'Christmas Eve'], [iso(y, 12, 25), 'Christmas Day'], [iso(y, 12, 31), 'New Year’s Eve'],
  ]);
  cache.set(y, map);
  return map;
}
export const holidayOn = (isoDate) => holidaysFor(Number(isoDate.slice(0, 4))).get(isoDate) ?? null;
// Plain-words note for a picked holiday.
export const holidayNote = (name) => /Valentine|New Year’s Eve/.test(name) ? 'busy night: places book up fast' : /Halloween|Mother|Father|Easter/.test(name) ? 'busier than usual' : 'many places close or change hours';
