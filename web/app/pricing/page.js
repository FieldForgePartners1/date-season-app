import Link from 'next/link';
import Brand from '../../components/Brand';
import SiteFooter from '../../components/SiteFooter';
import { PLANS, EXTRA_DATE, DATES_PER_MONTH } from '../../lib/plans';

export const metadata = { title: 'Pricing · Mallow', description: 'What Mallow will cost after the pilot. Free during the pilot, no card.', robots: { index: true } };

const money = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export default function Pricing() {
  return (
    <main className="wrap stack" id="main">
      <header className="topbar"><Brand /><Link className="btn small" href="/start">Plan a date free</Link></header>
      <div className="price-pilot" role="note">
        <strong>Free during the pilot.</strong> These are the prices after it. We take no card now, and nothing will charge you unless you choose a plan later.
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <h1 style={{ margin: "0 0 10px" }}>Dates, planned for you</h1>
        <p className="muted" style={{ margin: 0 }}>One date for $29, or two a month for $39. Each one built from real places near you, checked against published opening hours, and hidden behind a clue. What you spend at the places is up to you.</p>
      </div>
      <div className="price-grid">
        {PLANS.map((p) => (
          <section key={p.id} className="card price-card stack" data-best={p.best ? '' : undefined} aria-labelledby={`plan-${p.id}`}>
            {p.best && <span className="pill price-flag">Most flexible</span>}
            {p.single && <span className="pill price-flag">Try it once</span>}
            {p.giftable && <span className="pill price-flag gift">🎁 Giftable</span>}
            <h2 id={`plan-${p.id}`} style={{ margin: 0 }}>{p.name}</h2>
            <p className="price-amt"><b>${p.price}</b> <span className="muted">{p.per}</span></p>
            {!p.single && <p className="small muted" style={{ margin: 0 }}>
              {p.perOuting ? `${money(p.perOuting)} a date.` : `${money(p.perMonth)} a month. Saves $${p.saves}.`}
            </p>}
            <p style={{ margin: 0 }}>{p.blurb}</p>
            <ul className="price-list small">{p.includes.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        ))}
      </div>
      <p className="small muted" style={{ margin: 0 }}><strong>Meeting someone?</strong> <Link href="/meet">Pick a spot for us</Link> is $10: you each share a few preferences and Mallow picks one place for about an hour. Make it a longer date for $19 more, with up to two more stops after. That’s $29 in all, the same as one date.</p>
      <p className="small muted" style={{ margin: 0 }}>Want more than {DATES_PER_MONTH}? On Monthly or Yearly, add a date any month for ${EXTRA_DATE}.</p>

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
        <p>Give one date for $29 or a month of two for $69. Either is a single payment that never renews. You write a personal note and pick the day it opens. Send the link whenever you like: it stays wrapped until then. There’s a printable gift card with a QR code too. The month costs more per date than Monthly because it’s made to give.</p>
        <h3>Does the price include the dates themselves?</h3>
        <p>No. You pay the places directly: coffee, tickets, dinner. You set the budget and Mallow plans inside it.</p>
      </section>
      <div className="row" style={{ gap: 12 }}>
        <Link className="btn" href="/start?dates=1">Plan one date free →</Link> <Link className="btn ghost" href="/start">Plan a month free</Link>
        <span className="small muted">About 3 minutes. Free during the pilot · No card required.</span>
      </div>
      <SiteFooter />
    </main>
  );
}
