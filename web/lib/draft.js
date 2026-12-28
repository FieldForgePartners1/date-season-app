import { againHash } from './again.js';

// A half-finished signup, kept on this phone only. Opening /start and leaving isn't an answer, so it isn't
// saved, and nobody who only looked is greeted with "Welcome back".
export const DRAFT = 'mallow:signup';
// The answers behind the last plan sent off, so a plan that fails can be changed instead of retyped.
export const ANSWERS = 'mallow:answers';
const DAYS_30 = 30 * 864e5;

export const worthKeeping = (d) => !!d?.f && ((Number(d.step) || 0) > 0 || !!d.f.area?.trim() || d.f.dates?.length > 0 || d.f.guests?.length > 0);

export function readDraft(raw, now = Date.now()) {
  try {
    const d = JSON.parse(raw || 'null');
    return worthKeeping(d) && now - (d.at ?? 0) < DAYS_30 ? d : null;
  } catch { return null; }
}

// Answers sent for one plan. `token` is that plan's planner link, when the caller needs an exact match.
export function readAnswers(raw, token, now = Date.now()) {
  try {
    const a = JSON.parse(raw || 'null');
    return a?.f && a.token && (!token || a.token === token) && now - (a.at ?? 0) < DAYS_30 ? a : null;
  } catch { return null; }
}

// from: { kind, token } of the plan being left, so signup can offer the same people.
export const nextDateHref = (town, family = false, from = null, theme = null) => `/start?dates=1${town ? `&area=${encodeURIComponent(town)}` : ''}${family ? '&for=family' : ''}${theme ? `&theme=${theme}` : ''}${from ? againHash(from.kind, from.token) : ''}`;
