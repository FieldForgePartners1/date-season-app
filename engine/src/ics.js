// Calendar holds for a season (RFC 5545 .ics). Sent at the start of the month so both partners'
// calendars are blocked. Two versions:
//   couple  - what both partners get: time block, teaser, no venues (keeps the surprise)
//   planner - mode A only: same blocks plus stops, addresses and booking tasks
//   kept    - the planner's own plan: stops and tasks, plainly worded, no Mallow, clues or teasers
// Times are written in UTC from the profile's utcOffset. (Production: derive the offset per date
// from an IANA time zone so dates that cross a daylight-saving change stay correct.)

import { profileOffset } from './tz.js';
import { themeFor } from './themes.js';

const pad = (n) => String(n).padStart(2, '0');

function utcStamp(isoDate, hhmm, utcOffset) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, h - utcOffset, min));
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00Z`;
}

// Escape text per RFC 5545 and fold lines at 75 octets.
const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) { out.push(cur); cur = ' ' + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

// One entry per date that passed its checks, shared by the calendar file and the Google link.
export function seasonEvents(profile, shortlist, draft, results, version = 'couple') {
  if (version === 'planner' && profile.mode === 'B') throw new Error('Mode B has no planner version: both partners are surprised.');
  const theme = themeFor(profile.theme);
  const noun = profile.vibe === 'friends' || profile.party?.kind === 'group' ? 'adventure' : 'date';
  const byDate = new Map(shortlist.dates.map((d) => [d.date, d]));
  const resByDate = new Map(results.map((r) => [r.date, r]));
  return (draft.dates ?? []).flatMap((d, i) => {
    const sl = byDate.get(d.date);
    const res = resByDate.get(d.date);
    if (!sl || !res?.ok) return []; // never put an unvalidated date on anyone's calendar
    let desc = `${d.teaser}\n\nDetails unlock in the app on the day. Keep this time free.`;
    let location = 'Somewhere secret (revealed on the day)';
    if (version === 'planner' || version === 'kept') {
      desc = version === 'kept' ? '' : `${desc}\n\nPLANNER ONLY:\n`;
      desc += res.stops.map((s) => `${s.arrive}-${s.leave} ${s.name}, ${s.address}`).join('\n');
      if (d.bookingTasks?.length) desc += '\n\nTo reserve:\n- ' + d.bookingTasks.join('\n- ');
      if (d.prepTasks?.length) desc += '\n\nPrep at home:\n- ' + d.prepTasks.join('\n- ');
      location = res.stops[0] ? `${res.stops[0].name}, ${res.stops[0].address}` : location;
    }
    return [{
      date: d.date, desc, location,
      start: utcStamp(d.date, sl.start, profileOffset(profile, d.date)),
      end: utcStamp(d.date, sl.end, profileOffset(profile, d.date)),
      title: version === 'kept' ? `Our ${noun}` : `${theme.name} ${noun} ${i + 1}: details locked`,
      alarm: version === 'kept' ? `Tomorrow: our ${noun}` : `Tomorrow: a${noun === 'adventure' ? 'n adventure' : ' date'} is waiting. Check the app for your first clue.`,
    }];
  });
}

// Opens Google Calendar with the entry filled in, for phones that don't open calendar files.
export const googleUrl = (e) => `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${e.start}/${e.end}`, details: e.desc, location: e.location })}`;

export function seasonIcs(profile, shortlist, draft, results, version = 'couple') {
  const events = seasonEvents(profile, shortlist, draft, results, version);
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//date-engine//season//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(version === 'kept' ? 'Our plans' : `Mallow · ${themeFor(profile.theme).name}`)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const e of events) lines.push(
    'BEGIN:VEVENT',
    `UID:${profile.id}-${e.date}-${version}@date-engine`,
    `DTSTAMP:${now}`,
    `DTSTART:${e.start}`,
    `DTEND:${e.end}`,
    fold(`SUMMARY:${esc(e.title)}`),
    fold(`DESCRIPTION:${esc(e.desc)}`),
    fold(`LOCATION:${esc(e.location)}`),
    'TRANSP:OPAQUE',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P1D', fold(`DESCRIPTION:${esc(e.alarm)}`), 'END:VALARM',
    'END:VEVENT',
  );
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
