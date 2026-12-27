import { publicPage, crumbs } from '../../lib/seo.js';
import JsonLd from '../../components/JsonLd';
import Link from 'next/link';
import SiteHeader from '../../components/SiteHeader';
import SiteFooter from '../../components/SiteFooter';
import { PullQuote } from '../../components/QuoteCarousel';
import { quoteBy } from '../../data/testimonials';
import { PLANS, GROUPS, EXTRA_DATE, DATES_PER_MONTH } from '../../lib/plans';

export const metadata = publicPage({ path: '/pricing', title: 'Pricing · Mallow', description: 'What Mallow will cost after the pilot. Free during the pilot, no card.' });

const money = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export default function Pricing() {
  return (
    <main className="wrap stack" id="main">
      <JsonLd data={crumbs('/pricing', 'Pricing')} />
      <SiteHeader />
      <div className="price-pilot" role="note">
        <strong>Free during the pilot.</strong> These are the prices after it. We take no card now, and nothing will charge you unless you choose a plan later.
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <h1 style={{ margin: "0 0 10px" }}>What Mallow will cost</h1>
        <p className="muted" style={{ margin: 0 }}>Try Mallow on a first meet for $10, plan one date for $29, or get two a month for $39. Each is built from real places near you. What you spend at the places is up to you.</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.id} className="price-group stack" aria-labelledby={`grp-${g.id}`}>
          <div><h2 id={`grp-${g.id}`} style={{ margin: 0 }}>{g.name}</h2><p className="small muted" style={{ margin: 0 }}>{g.note}</p></div>
          <div className="price-grid">
            {PLANS.filter((p) => p.group === g.id).map((p) => (
              <section key={p.id} className="card price-card stack" data-best={p.best ? '' : undefined} aria-labelledby={`plan-${p.id}`}>
                {p.best && <span className="pill price-flag">Most flexible</span>}
                {p.savePct && <span className="pill price-flag">Save {p.savePct}%</span>}
                {p.giftable && <span className="pill price-flag gift">🎁 Giftable</span>}
                <h3 id={`plan-${p.id}`} style={{ margin: 0 }}>{p.name}</h3>
                <p className="price-amt"><b>${p.price}</b> <span className="muted">{p.per}</span>{p.addOn && <span className="muted"> · +${p.addOn.price} to make it longer</span>}</p>
                {!p.single && !p.addOn && <p className="small muted" style={{ margin: 0 }}>
                  {p.perOuting ? `${money(p.perOuting)} a date.` : `${money(p.perMonth)} a month.`}
                </p>}
                <p style={{ margin: 0 }}>{p.blurb}</p>
                <ul className="price-list small">{p.includes.map((x) => <li key={x}>{x}</li>)}</ul>
                {p.href && <Link className="btn small ghost" href={p.href} style={{ alignSelf: 'flex-start' }}>Try it</Link>}
              </section>
            ))}
          </div>
        </section>
      ))}
      <p className="small muted" style={{ margin: 0 }}>Want more than {DATES_PER_MONTH}? On Monthly or Yearly, add a date any month for ${EXTRA_DATE}.</p>
      <PullQuote q={quoteBy('Brandon K.')} />

      <section className="stack prose" aria-labelledby="faq-h" style={{ maxWidth: 680 }}>
        <h2 id="faq-h">Good questions</h2>
        <h3>Can we try just one date?</h3>
        <p>Yes. One date is $29, paid once, nothing renews. If you like it, Monthly gives you two a month for $39, so the second date costs $10.</p>
        <h3>What do we get for a month?</h3>
        <p>Two dates on days you pick. For each: a plan of real stops with times, a clue that hides where you’re going, puzzles and challenges for points, reminders for anything to reserve, and calendar entries. You go on the dates; Mallow does the planning.</p>
        <h3>Why keep going after the first month?</h3>
        <p>Each month learns from the last. Tap “more like this” or “less like this” after a date and the next plans lean that way. Your page keeps the photos and the toast level, so it builds into a record of your year.</p>
        <h3>Can we move, skip or pause?</h3>
        <p>Yes. Move a date to another day, or drop one, from your planner page. You can do both today in the pilot. On a paid plan you’ll also be able to pause for a month or cancel in two taps. No calls, no forms.</p>
        <h3>How does the gift work?</h3>
        <p>Give one date for $29 or four dates for $69. Either is a single payment that never renews. You write a personal note and pick the day it opens. Send the link whenever you like: it stays wrapped until then. There’s a printable gift card with a QR code too.</p>
        <h3>Does the price include the dates themselves?</h3>
        <p>No. You pay the places directly: coffee, tickets, dinner. You set the budget and Mallow plans inside it.</p>
      </section>
      <div className="row" style={{ gap: 12 }}>
        <Link className="btn" href="/start?dates=1">Plan a date free →</Link> <Link className="btn ghost" href="/start">Plan a month of dates</Link>
        <span className="small muted">About 3 minutes. Free during the pilot · No card required.</span>
      </div>
      <SiteFooter />
    </main>
  );
}
