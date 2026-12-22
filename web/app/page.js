import Link from 'next/link';
import Mascot from '../components/Mascot';
import Brand from '../components/Brand';
import Roamer from '../components/Roamer';
import { currentUser } from '../lib/auth.js';
import ChatSpeech from '../components/ChatSpeech';
import WelcomeBack from '../components/Remember';
import EmailLink from '../components/EmailLink';
import { RANKS } from '../lib/ranks';
import { THEMES } from '@date-season/engine/themes';
import Moments from '../components/Moments';
import Carousel from '../components/Carousel';
import { approvedQuotes } from '../lib/quotes';
import { TESTIMONIALS } from '../data/testimonials';
import { PHOTOS } from '../data/photos';

// Mallow's chat on the home page: each line connects a worry to what Mallow does about it.
const SAYS = [
  'Psst. I’m Mallow. I plan your dates. You two just enjoy them.',
  'Tired of “what do you want to do?” Give me your free days.',
  'I find real places near you, open when you’ll be there.',
  'Each date hides behind a clue. Solve it on the day.',
  'Murals, secret benches, photo challenges… all worth points.',
  'Toast me all the way to Campfire legends. I dare you.',
];

const STEPS = [
  ['Pick your free days', 'Up to 6. Mornings, evenings or all day.'],
  ['Mallow plans the best 2', 'Real places, open and close by.'],
  ['Solve the clue on the day', 'Each date stays a surprise.'],
  ['It gets better', 'Say “more of this” and next month leans your way.'],
];

// One example month, so the page shows the product instead of describing it.
const MONTH = [
  ['Fri', '9', 'Dinner, then a late jazz set', 'Romantic'],
  ['Sat', '17', 'Trail walk and a bakery stop', 'Outdoors'],
  ['Thu', '22', 'Comedy club, tacos after', 'Playful'],
  ['Sat', '31', 'Day trip, surprise ending', 'Day trip'],
];

const EARN = [
  ['+20', 'Crack the code early', 'Two days before the date'],
  ['+10', 'Solve the riddle', 'The morning of the date'],
  ['+2–10', 'Photo & video challenges', 'During the date'],
  ['+5–10', 'Bonus spots', 'Murals, famous benches, hidden views'],
  ['+5', 'Guess-offs', 'Closest guess wins, and earns 🍡 to spend'],
];

const USUAL = ['The same three restaurants', 'An evening lost to reviews', 'Showing up to find it closed', '“What do you want to do?”'];
const MALLOW = ['A different date every time', 'Only places that are open', 'On both your calendars', 'A clue to solve on the day'];

function Tick({ off }) {
  return (
    <svg className="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {off ? <path d="M7 12h10" /> : <path d="M5 12.5l4.2 4.2L19 7" />}
    </svg>
  );
}

export default async function Home({ searchParams }) {
  const deleted = (await searchParams)?.deleted;
  const user = await currentUser().catch(() => null);
  const quotes = [...TESTIMONIALS, ...(await approvedQuotes())];
  return (
    <main className="wrap wide">
      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          {!deleted && <WelcomeBack />}
          {!deleted && (user ? <a className="signin-link" href="/me">My dates</a> : <a className="signin-link" href="/login">Sign in</a>)}
          <span className="pill">Private pilot</span>
        </div>
      </header>
      {deleted && <p className="note small" role="status" style={{ marginTop: -24, marginBottom: 24 }}>Your dates are deleted.</p>}

      <section className="hero">
        <div>
          <div className="row" style={{ alignItems: 'flex-end', gap: 14, marginBottom: 28, flexWrap: 'nowrap' }}>
            <Mascot interactive theme="valentines" />
            <ChatSpeech lines={SAYS} />
          </div>
          <h1>A month of dates, <em>planned for you.</em></h1>
          <p className="lede">Pick your free days. Mallow plans each date from real places near you, hidden behind a clue.</p>
          <div className="hero-cta">
            <Link className="btn" href="/start">Plan my month <span className="arrow" aria-hidden="true">→</span></Link>
            <span className="muted small">3 minutes. No account.</span>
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
        <div className="card raised with-mallow">
          <h2 id="vs-h" style={{ margin: 0 }}>A month with Mallow</h2>
          <ul>{MALLOW.map((t) => <li key={t}><Tick /><span>{t}</span></li>)}</ul>
          <Roamer />
        </div>
      </section>

      <section className="how" aria-labelledby="how-h">
        <div className="how-head">
          <p className="eyebrow" style={{ margin: 0 }}>How it works</p>
          <h2 id="how-h">You pick when. <em>Mallow does the rest.</em></h2>
        </div>
        <ol className="steps big">
          {STEPS.map(([t, d]) => <li key={t}><div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div></li>)}
        </ol>
      </section>

      <section className="points" aria-labelledby="pts-h">
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>Points along the way</p>
          <h2 id="pts-h">Earn points. <em>Toast Mallow.</em></h2>
          <ul className="earn">{EARN.map(([n, t, d]) => <li key={t}><b>{n}</b><span><strong>{t}</strong><span className="muted small">{d}</span></span></li>)}</ul>
          <div className="shop-teaser">
            <p style={{ margin: 0 }}><strong>🍡 The favor shop</strong> <span className="muted small">Win Guess-offs, earn marshmallows, cash them in. Your partner has to honor it.</span></p>
            <div className="row" style={{ gap: 6 }}>{['Breakfast in bed', 'Skip one chore', 'I pick dinner', 'You plan the next date'].map((x) => <span key={x} className="pill">{x}</span>)}</div>
          </div>
        </div>
        <div className="card toast-ladder">
          <p className="eyebrow" style={{ margin: '0 0 10px' }}>How toasted are you two?</p>
          <ol>{[...RANKS].reverse().map((r, i) => <li key={r.name} data-top={i === 0 || undefined}><span className="tl-emoji" aria-hidden="true">{r.emoji}</span><span><strong>{r.name}</strong><span className="muted small">{r.line}</span></span></li>)}</ol>
        </div>
      </section>

      <section className="dates-like" aria-labelledby="dl-h">
        <p className="eyebrow" style={{ margin: 0 }}>A month of this</p>
        <h2 id="dl-h">Dates you’d <em>never plan yourselves.</em></h2>
        <Carousel items={PHOTOS} label="Date ideas" />
      </section>

      <section className="future" aria-labelledby="fu-h">
        <p className="eyebrow" style={{ margin: 0 }}>Your next month</p>
        <h2 id="fu-h">Four dates. Four costumes. <em>All yours.</em></h2>
        <p className="muted" style={{ margin: 0 }}>Every date comes with silly challenges, guess-offs and photo dares. Every photo gets Mallow in that month’s costume.</p>
      </section>

      <section className="stamped" aria-labelledby="st-h">
        <h2 id="st-h" className="sr-only">Four themed dates</h2>
        <Moments themes={Object.entries(THEMES).map(([id, t]) => ({ id, name: t.name, palette: t.palette }))} />
      </section>

      {quotes.length > 0 && (
        <section className="voices" aria-labelledby="vo-h">
          <p className="eyebrow" style={{ margin: 0 }}>From the pilot</p>
          <h2 id="vo-h">Couples who tried it</h2>
          <div className="voice-grid">{quotes.map((t) => (
            <figure key={t.quote} className="card voice"><blockquote className="serif">“{t.quote}”</blockquote>
              <figcaption className="small muted">{t.who}{t.where ? `, ${t.where}` : ''}{t.month ? ` · ${t.month}` : ''}</figcaption></figure>
          ))}</div>
        </section>
      )}

      <section className="closer">
        <div>
          <h2 style={{ margin: 0 }}>Next month could already be planned.</h2>
          <p className="muted" style={{ margin: '8px 0 0' }}>3 minutes now, 2 great dates later.</p>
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
