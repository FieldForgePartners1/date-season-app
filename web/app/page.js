import Link from 'next/link';
import Mascot from '../components/Mascot';

const STEPS = [
  ['Tell us your free nights', 'Which evenings work, how far you’ll go, what you both love and what you’ll spend. About four minutes; you can just talk.'],
  ['Mallow plans the month', 'Every stop is a real place near you, open that night, well reviewed and close to the next. No two nights alike.'],
  ['You enjoy it', 'The nights go on both your calendars. Each date stays a surprise until a clue unlocks it on the day.'],
];

// One example month, so the page shows the product instead of describing it.
const MONTH = [
  ['Fri 9', 'Dinner, then a late jazz set', 'Romantic'],
  ['Sat 17', 'Morning trail walk and a bakery stop', 'Outdoors'],
  ['Thu 22', 'Comedy club and tacos after', 'Playful'],
  ['Sat 31', 'A day trip with a surprise ending', 'Day trip'],
];

export default async function Home({ searchParams }) {
  const deleted = (await searchParams)?.deleted;
  return (
    <main className="wrap wide">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 40 }}>
        <strong className="serif" style={{ fontSize: '1.25rem' }}>Mallow</strong>
        <span className="pill">Private pilot</span>
      </div>
      {deleted && <p className="note small" role="status" style={{ marginTop: -24, marginBottom: 24 }}>Your season is deleted.</p>}

      <div className="split">
        <section>
          <div className="row" style={{ alignItems: 'flex-end', gap: 16, marginBottom: 24, flexWrap: 'nowrap' }}>
            <Mascot interactive theme="valentines" />
            <div className="speech">Psst. I’m Mallow. I do the planning. You two just enjoy it.</div>
          </div>
          <h1>A month of dates, planned for you.</h1>
          <p className="muted" style={{ fontSize: '1.15rem', maxWidth: '50ch' }}>
            Pick the nights you’re free. Mallow plans each one from real places near you, checks they’re open, and puts
            them on both your calendars. Keep it fresh without spending your evenings researching.
          </p>
          <div className="row" style={{ margin: '28px 0 8px' }}>
            <Link className="btn" href="/start">Plan my month</Link>
            <span className="muted small">About 4 minutes. No account needed.</span>
          </div>
        </section>

        <aside className="stack" style={{ marginTop: 32, gap: 16 }} aria-label="Example month">
          <div className="card stack" style={{ gap: 10 }}>
            <p className="eyebrow" style={{ margin: 0 }}>Your January, planned</p>
            {MONTH.map(([d, what, kind]) => (
              <div key={d} className="row" style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'nowrap' }}>
                <span><strong style={{ display: 'inline-block', minWidth: 56 }}>{d}</strong> {what}</span>
                <span className="pill small">{kind}</span>
              </div>
            ))}
          </div>
          <div className="card stack envelope locked" aria-label="Example of a sealed date">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <p className="eyebrow" style={{ margin: 0 }}>And each one arrives sealed</p>
              <span className="pill">Sat · 10am</span>
            </div>
            <p className="rich" style={{ margin: 0 }}>{'Paws and boots leave notes behind.\nOverhead, the branches drip.\nLinger where the path bends...'}</p>
            <p className="note" style={{ margin: 0 }}>Solve the clue on the day to see where you’re going.</p>
          </div>
        </aside>
      </div>

      <section style={{ marginTop: 72, maxWidth: 640 }}>
        <p className="eyebrow">How it works</p>
        <ol className="steps">
          {STEPS.map(([t, d]) => <li key={t}><div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div></li>)}
        </ol>
        <p className="muted small" style={{ marginTop: 28 }}>
          You choose how romantic: date night, fun and playful, or just friends. Plan it as a surprise for your partner
          (you make the bookings, in a tap or two), or let Mallow surprise you both with free dates that need no booking.
          After each date, tell Mallow “more of this” or “less of this” and next month gets better.
        </p>
      </section>
    </main>
  );
}
