import Link from 'next/link';
import Mascot from '../components/Mascot';
import WelcomeBack from '../components/Remember';
import EmailLink from '../components/EmailLink';

const STEPS = [
  ['Tell us when you’re free', 'A morning, a whole day or an evening: whichever works, how far you’ll go, what you both love and what you’ll spend. About four minutes, and you can just talk instead of typing.'],
  ['Mallow plans the month', 'Every stop is a real place near you, open when you’ll be there, well reviewed and close to the next. No two dates alike.'],
  ['You two enjoy it', 'The dates land on both your calendars. Each date stays a surprise until a clue unlocks it on the day.'],
  ['It gets better', 'After each date, tell Mallow “more of this” or “less of this”. Next month leans your way.'],
];

// One example month, so the page shows the product instead of describing it.
const MONTH = [
  ['Fri', '9', 'Dinner, then a late jazz set', 'Romantic'],
  ['Sat', '17', 'Trail walk and a bakery stop', 'Outdoors'],
  ['Thu', '22', 'Comedy club, tacos after', 'Playful'],
  ['Sat', '31', 'Day trip, surprise ending', 'Day trip'],
];

const USUAL = ['The same three restaurants', 'An evening lost to tabs and reviews', 'Showing up to find it closed', '“What do you want to do?” “Don’t mind.”'];
const MALLOW = ['A different kind of date each time, day or night', 'Planned from places open when you’ll be there', 'On both your calendars before the month starts', 'A clue to solve on the day, so there’s something to look forward to'];

function Tick({ off }) {
  return (
    <svg className="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {off ? <path d="M7 12h10" /> : <path d="M5 12.5l4.2 4.2L19 7" />}
    </svg>
  );
}

export default async function Home({ searchParams }) {
  const deleted = (await searchParams)?.deleted;
  return (
    <main className="wrap wide">
      <header className="topbar">
        <Link href="/" className="brand"><span className="brand-dot" aria-hidden="true" />Mallow</Link>
        <span className="pill">Private pilot</span>
      </header>
      {deleted && <p className="note small" role="status" style={{ marginTop: -24, marginBottom: 24 }}>Your dates are deleted.</p>}
      {!deleted && <WelcomeBack />}
      {!deleted && <div className="lost-link"><EmailLink api="/api/links" find compact title="Already planning? Find my dates" blurb="Use the email and code you saved." /></div>}

      <section className="hero">
        <div>
          <div className="row" style={{ alignItems: 'flex-end', gap: 14, marginBottom: 28, flexWrap: 'nowrap' }}>
            <Mascot interactive theme="valentines" />
            <div className="speech">Psst. I’m Mallow. I do the planning. You two just enjoy it.</div>
          </div>
          <h1>A month of dates, <em>planned for you.</em></h1>
          <p className="lede">
            Pick the days or nights you’re free. Mallow plans each one from real places near you, checks they’re open, and puts
            them on both your calendars. Fresh every time, with none of the research.
          </p>
          <div className="hero-cta">
            <Link className="btn" href="/start">Plan my month <span className="arrow" aria-hidden="true">→</span></Link>
            <span className="muted small">About 4 minutes. No account needed.</span>
          </div>
        </div>

        <div className="stage" aria-label="Example month">
          <div className="card raised month">
            <p className="eyebrow" style={{ margin: '0 0 6px' }}>Your January, planned</p>
            {MONTH.map(([dow, day, what, kind]) => (
              <div key={day} className="month-row">
                <span className="month-day"><small>{dow}</small>{day}</span>
                <span>{what}</span>
                <span className="pill">{kind}</span>
              </div>
            ))}
          </div>
          <div className="card raised sealed envelope locked" aria-label="Example of a sealed date">
            <span className="wax" aria-hidden="true">M</span>
            <p className="eyebrow" style={{ margin: '0 0 8px' }}>Saturday, 10am · sealed</p>
            <p className="rich serif" style={{ margin: 0, fontSize: '1.08rem', lineHeight: 1.5 }}>{'Paws and boots leave notes behind.\nOverhead, the branches drip.\nLinger where the path bends…'}</p>
            <p className="note" style={{ marginTop: 12 }}>Solve it on the day to see where you’re going.</p>
          </div>
        </div>
      </section>

      <section className="versus" aria-labelledby="vs-h">
        <div className="card usual">
          <p className="eyebrow" style={{ margin: 0 }}>The usual weekend</p>
          <ul>{USUAL.map((t) => <li key={t}><Tick off /><span>{t}</span></li>)}</ul>
        </div>
        <div className="card raised">
          <h2 id="vs-h" style={{ margin: 0 }}>A month with Mallow</h2>
          <ul>{MALLOW.map((t) => <li key={t}><Tick /><span>{t}</span></li>)}</ul>
        </div>
      </section>

      <section className="how" aria-labelledby="how-h">
        <div className="how-head">
          <p className="eyebrow" style={{ margin: 0 }}>How it works</p>
          <h2 id="how-h">You pick when. <em>Mallow does the rest.</em></h2>
          <p className="muted">
            Choose how romantic: date night, fun and playful, or just friends. Plan it as a surprise for your partner (you
            make the bookings, in a tap or two), or let Mallow surprise you both with free dates that need no booking.
          </p>
        </div>
        <ol className="steps big">
          {STEPS.map(([t, d]) => <li key={t}><div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div></li>)}
        </ol>
      </section>

      <section className="closer">
        <div>
          <h2 style={{ margin: 0 }}>Next month could already be planned.</h2>
          <p className="muted" style={{ margin: '8px 0 0' }}>Four minutes now, four good dates later.</p>
        </div>
        <Link className="btn" href="/start">Plan my month <span className="arrow" aria-hidden="true">→</span></Link>
      </section>

      <footer className="foot small muted">
        <span>Mallow · private pilot</span>
        <span>Real places, checked for opening hours. PG to PG-13.</span>
      </footer>
    </main>
  );
}
