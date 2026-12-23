'use client';
// Planner page: the plan this month runs on (the free pilot), what it would cost after the pilot, the
// controls to move or drop a date, and a one-tap "which plan would you pick?" that tests the prices.
import { useState } from 'react';
import Link from 'next/link';
import { PLANS, GROUPS, DATES_PER_MONTH, EXTRA_DATE, SINGLE_DATE } from '../lib/plans';

const PICKS = [...GROUPS.map((g) => [g.name, PLANS.filter((p) => p.group === g.id).map((p) => [p.id, `${p.name} · $${p.price}${p.addOn ? ` (+$${p.addOn.price})` : ''}`])]), ['', [['none', 'Probably none']]]];

export default function PlanCard({ v, token, onView, n }) {
  const [msg, setMsg] = useState('');
  const u = v.usage;
  if (!u) return null;
  const pick = async (plan) => {
    setMsg('Saving…');
    try {
      const r = await fetch(`/api/p/${token}/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planPick: plan }) });
      const j = await r.json();
      if (j.view) onView(j.view);
      setMsg(j.ok ? 'Thanks, noted. Nothing is charged.' : j.error ?? 'Could not save.');
    } catch { setMsg('Could not reach the server.'); }
  };
  return (
    <section className="card stack" style={{ marginBottom: 16 }} aria-labelledby="plan-h">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 id="plan-h" style={{ margin: 0 }}>Your plan</h2>
        <span className="pill">Pilot · free</span>
      </div>
      <p style={{ margin: 0 }}>
        This month: <b>{u.dates} {u.dates === 1 ? n.one : n.many}</b> planned{u.opened ? <>, <b>{u.opened}</b> opened so far</> : ''}.
      </p>
      {v.group
        ? <p className="small muted" style={{ margin: 0 }}>Group pricing comes after the pilot. For now it’s free.</p>
        : u.dates === 1 ? <p className="small muted" style={{ margin: 0 }}>After the pilot, one date is ${SINGLE_DATE}. Monthly is $39 for {DATES_PER_MONTH}, so a second costs $10. <Link href="/pricing">All prices</Link></p>
        : <p className="small muted" style={{ margin: 0 }}>
            After the pilot, Mallow Monthly is $39 for {DATES_PER_MONTH} {n.many}
            {u.extra > 0 ? <>, plus ${EXTRA_DATE} for each extra. This month would be <b>${u.monthly}</b> ({u.extra} extra).</> : '. This month fits inside it.'}
            {' '}<Link href="/pricing">All prices</Link>
          </p>}
      <div className="stack" style={{ gap: 6 }}>
        <p className="small" style={{ margin: 0 }}><strong>Change of plans?</strong></p>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn small ghost" href="#dates">Move or drop a {n.one}</a>
        </div>
        <p className="small muted" style={{ margin: 0 }}>Open a {n.one} below: “Move day” is under When, and “Remove {n.one}” is at the bottom (you can put it back). On paid plans you’ll also be able to pause a month or cancel in two taps.</p>
      </div>
      {!v.group && (
        <div className="stack" style={{ gap: 6 }}>
          <p className="small" style={{ margin: 0 }}><strong>Quick question:</strong> after the pilot, which would you pick?</p>
          <div className="plan-picks" role="radiogroup" aria-label="Which plan would you pick">
            {PICKS.map(([name, opts]) => (
              <div key={name || 'none'} className="pick-group"><span className="small muted">{name || '\u00a0'}</span>
                <div className="chips">{opts.map(([id, label]) => (
                  <button key={id} type="button" role="radio" className="chip" aria-checked={v.planPick === id} aria-pressed={v.planPick === id} onClick={() => pick(id)}>{label}</button>
                ))}</div>
              </div>
            ))}
          </div>
          <span className="small muted" role="status">{msg || 'Just a pick. No card, no charge.'}</span>
        </div>
      )}
    </section>
  );
}
