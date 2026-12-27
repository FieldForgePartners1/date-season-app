import { after } from 'next/server';
import { byPlannerToken, plannerView } from '../../../../../lib/seasons.js';
import { claimFix, autoFix } from '../../../../../lib/fix.js';
import { completion } from '../../../../../lib/ai.js';
import { json, notFound } from '../../../../../lib/http.js';

export const maxDuration = 300; // about a minute a date

// The planner page asks for this when it sees a date that needs a fix. Safe to call again: a running fix
// isn't started twice, and each date is only fixed once.
export async function POST(_req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const claim = completion() ? await claimFix(s) : null;
  if (claim) after(() => autoFix(s.id, claim));
  return json(plannerView(s));
}
