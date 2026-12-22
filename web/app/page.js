import LegendVideo from '../components/LegendVideo';
import Link from 'next/link';
import Mascot from '../components/Mascot';
import Brand from '../components/Brand';
import Roamer from '../components/Roamer';
import { currentUser } from '../lib/auth.js';
import ChatSpeech from '../components/ChatSpeech';
import WelcomeBack from '../components/Remember';
import EmailLink from '../components/EmailLink';
import { THEMES } from '@date-season/engine/themes';
import Moments from '../components/Moments';
import Carousel from '../components/Carousel';
import { approvedQuotes } from '../lib/quotes';
import { TESTIMONIALS } from '../data/testimonials';
import HeroEnvelope from '../components/HeroEnvelope';
import SiteFooter from '../components/SiteFooter';
import { PHOTOS } from '../data/photos';

// Mallow's chat on the home page: each line connects a worry to what Mallow does about it.
const SAYS = [
  'Psst. I’m Mallow. I plan your dates. You two just enjoy them.',
  'Tired of “what do you want to do?” Give me your free days.',
  'I find real places near you, open when you’ll be there.',
  'Each date hides behind a clue. Solve it on the day.',
  'Try the sealed date on this page. Go on.',
];

const STEPS = [
  ['Pick your free days', 'Offer up to 4. Mornings, evenings or all day.'],
  ['Mallow plans the best 2', 'Real places, open and close by.'],
  ['Solve the clue on the day', 'Each date stays a surprise.'],
  ['It gets better', 'Say “more of this” and next month leans your way.'],
];

const USUAL = ['The same three restaurants', 'An evening lost to reviews', 'Showing up to find it closed', '“What do you want to do?”'];
const MALLOW = ['A different date every time', 'We check published opening hours', 'On both your calendars', 'A clue to solve on the day'];

function Tick({ off }) {
  return (
    <svg className="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {off ? <path d="M7 12h10" /> : <path d="M5 12.5l4.2 4.2L19 7" />}
    </svg>
  );
}

export const metadata = { robots: { index: true, follow: true } };

export default async function Home({ searchParams }) {
  const deleted = (await searchParams)?.deleted;
  const user = await currentUser().catch(() => null);
  const quotes = [...TESTIMONIALS, ...(await approvedQuotes())];
  return (
    <main className="wrap wide" id="main">
      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          {!deleted && <WelcomeBack />}
          {!deleted && (user ? <a className="signin-link" href="/me">My dates</a> : <a className="signin-link" href="/login">Sign in</a>)}
          <Link className="btn small top-cta" href="/start">Plan a date</Link>
          <span className="pill pilot-pill">Private pilot</span>
        </div>
      </header>
      {deleted && <p className="note small" role="status" style={{ marginTop: -24, marginBottom: 24 }}>Your dates are deleted.</p>}

      <section className="hero">
        <div>
          <div className="row" style={{ alignItems: 'flex-end', gap: 14, marginBottom: 28, flexWrap: 'nowrap' }}>
            <Mascot interactive theme="valentines" />
            <ChatSpeech lines={SAYS} />
          </div>
          <h1>Dates, <em>planned for you.</em></h1>
          <p className="lede">One night or a whole month. Mallow plans it from real places near you, and hides where you’re going behind a clue.</p>
          <div className="hero-cta">
            <div className="row" style={{ gap: 10 }}>
              <Link className="btn" href="/start?dates=1">Plan one date <span className="arrow" aria-hidden="true">→</span></Link>
              <Link className="btn ghost" href="/start">Plan a month</Link>
            </div>
            <Link className="small gift-link" href="/start?dates=1&gift=1">🎁 Giving it as a present? Plan a gift date</Link>
            <span className="small"><span className="pilot-offer">Free during the pilot · No card required</span><br /><span className="muted">About 3 minutes. No account needed.</span></span>
          </div>
          <Link className="hero-meet" href="/meet">
            <span aria-hidden="true" style={{ fontSize: '1.4rem' }}>📍</span>
            <span><strong>Pick a spot for us</strong><span className="small muted">You each share a few preferences. Mallow picks where to meet.</span></span>
            <span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="stage">
          <HeroEnvelope />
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
        <div className="how-cta">
          <Link className="btn" href="/start">Start planning <span className="arrow" aria-hidden="true">→</span></Link>
          <span className="small muted">Free during the pilot · No card required · <Link href="/pricing">Prices after the pilot</Link></span>
        </div>
      </section>


      <section className="legend" aria-labelledby="lg-h">
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>Where Mallow comes from</p>
          <h2 id="lg-h">The legend of <em>Mallow.</em></h2>
          <p className="muted" style={{ margin: 0 }}>Twenty seconds, sound optional.</p>
        </div>
        <LegendVideo />
        <details className="small legend-words">
          <summary>Read it instead</summary>
          <p>One Christmas Eve, the last marshmallow grew two small feet. Mallow drew his first map. It was terrible. But he remembered their favorite café. Two coffees. One slice of cake. Just like their first date.</p>
        </details>
        <Link className="legend-cta" href="/meet">Let Mallow pick a spot for us <span className="arrow" aria-hidden="true">→</span></Link>
      </section>

      <section className="dates-like" aria-labelledby="dl-h">
        <p className="eyebrow" style={{ margin: 0 }}>A month of this</p>
        <h2 id="dl-h">Dates you’d <em>never plan yourselves.</em></h2>
        <Carousel items={PHOTOS} label="Date ideas" />
      </section>


      <section className="stamped" aria-labelledby="st-h">
        <p className="eyebrow" style={{ margin: 0 }}>Every month, a new theme</p>
        <h2 id="st-h">Mallow dresses up. <em>You two just show up.</em></h2>
        <Moments themes={Object.entries(THEMES).map(([id, t]) => ({ id, name: t.name, palette: t.palette }))} />
      </section>

      <figure className="story" aria-labelledby="story-h">
        <p className="eyebrow" style={{ margin: 0 }} id="story-h">Where Mallow started</p>
        <p className="muted" style={{ margin: '6px 0 0' }}>Before Mallow was an app, one Christmas date hunt was planned by hand: clues, real places, a surprise at the end. This is what was said after.</p>
        <blockquote className="serif">“This was the best date I’ve ever had.”</blockquote>
        <figcaption className="small muted">H., on that hand-planned Christmas date hunt</figcaption>
      </figure>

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
          <p className="muted" style={{ margin: '8px 0 0' }}>3 minutes now, 2 great dates later. Free during the pilot · No card required. After the pilot, $29 for one date or $39 a month for two: <Link href="/pricing">see pricing</Link>.</p>
        </div>
        <Link className="btn" href="/start">Plan a date <span className="arrow" aria-hidden="true">→</span></Link>
      </section>

      <SiteFooter />
    </main>
  );
}
