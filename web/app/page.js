import LegendVideo from '../components/LegendVideo';
import Link from 'next/link';
import Mascot from '../components/Mascot';
import Brand from '../components/Brand';
import Reasons from '../components/Reasons';
import TextThreads from '../components/TextThreads';
import VisitCounter from '../components/Visit';
import { currentUser } from '../lib/auth.js';
import ChatSpeech from '../components/ChatSpeech';
import WelcomeBack from '../components/Remember';
import EmailLink from '../components/EmailLink';
import { THEMES } from '@date-season/engine/themes';
import Moments from '../components/Moments';
import Carousel from '../components/Carousel';
import { approvedQuotes } from '../lib/quotes';
import { TESTIMONIALS } from '../data/testimonials';
import HeroDates from '../components/HeroDates';
import QuoteCarousel from '../components/QuoteCarousel';
import SiteFooter from '../components/SiteFooter';
import { PHOTOS } from '../data/photos';

// Mallow's chat on the home page: each line connects a worry to what Mallow does about it.
const SAYS = [
  'Psst. I’m Mallow. I do the planning. You two do the dating.',
  'Tired of “what do you want to do?” Give me your free days.',
  'I find real places near you, open when you’ll be there.',
  'Each date hides behind a clue. Solve it on the day.',
  'One of the dates on this page is sealed. Have a guess.',
];

const STEPS = [
  ['Pick your free days', 'Offer up to 4. Mornings, evenings or all day.'],
  ['Mallow plans the best 2', 'Real places, open and close by.'],
  ['Solve the clue on the day', 'Each date stays a surprise.'],
  ['It gets better', 'Say “more of this” and next month leans your way.'],
];

// The strip under the hero. Each line is an approved claim in docs/BUYER-INTELLIGENCE.md or a step above.
const PERKS = [
  ['Real places near you', 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  ['On both your calendars', 'M5 6h14v14H5zM5 10.5h14M9 3.5V8M15 3.5V8'],
  ['You choose how romantic', 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z'],
  ['A clue for every date', 'M12 3.5l2 6 6 2-6 2-2 6-2-6-6-2 6-2z'],
];

export const metadata = { robots: { index: true, follow: true } };

export default async function Home({ searchParams }) {
  const deleted = (await searchParams)?.deleted;
  const user = await currentUser().catch(() => null);
  // Real words only. H.'s line is from the hand-planned Christmas hunt that started Mallow.
  const quotes = [{ quote: 'This was the best date I’ve ever had.', who: 'H.', where: 'on the hand-planned Christmas date hunt that started Mallow', theme: 'The best date' }, ...TESTIMONIALS, ...(await approvedQuotes())];
  return (
    <main className="wrap wide" id="main">
      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          {!deleted && <WelcomeBack />}
          {!deleted && (user ? <a className="signin-link" href="/me">My dates</a> : <a className="signin-link" href="/login">Sign in</a>)}
          <Link className="btn small ghost top-cta" href="/start" data-track="top">Plan a date</Link>
          <span className="pill pilot-pill">Private pilot</span>
        </div>
      </header>
      {deleted && <p className="note small" role="status" style={{ marginTop: -24, marginBottom: 24 }}>Your dates are deleted.</p>}

      <section className="hero-dates">
        <div className="row hero-chat">
          <Mascot interactive theme="valentines" />
          <ChatSpeech lines={SAYS} />
        </div>
        <div>
          <h1>Dates, <em>planned for you.</em></h1>
          <p className="lede">One night or a whole month. Mallow plans it from real places near you, and hides where you’re going behind a clue.</p>
        </div>
        <HeroDates />
        <div className="hero-cta">
          <Link className="btn" href="/start?dates=1" data-track="hero">Plan a date <span className="arrow" aria-hidden="true">→</span></Link>
          <Link className="btn ghost" href="/meet" data-track="hero-spot">Let Mallow pick a spot for us</Link>
          <span className="small"><span className="pilot-offer">Free during the pilot · No card required</span><br /><span className="muted">About 3 minutes. No account needed.</span></span>
        </div>
        <ul className="perks">
          {PERKS.map(([t, d]) => <li key={t}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{t}</li>)}
        </ul>
      </section>

      <Reasons />

      <TextThreads />

      <section className="how" aria-labelledby="how-h">
        <div className="how-head">
          <p className="eyebrow" style={{ margin: 0 }}>How it works</p>
          <h2 id="how-h">You pick when. <em>Mallow does the rest.</em></h2>
        </div>
        <ol className="steps big">
          {STEPS.map(([t, d]) => <li key={t}><div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div></li>)}
        </ol>
        <div className="how-cta">
          <Link className="btn" href="/start" data-track="how">Plan a date <span className="arrow" aria-hidden="true">→</span></Link>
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
        <Link className="legend-cta" href="/meet" data-track="legend">Let Mallow pick a spot for us <span className="arrow" aria-hidden="true">→</span></Link>
      </section>

      <section className="dates-like" aria-labelledby="dl-h">
        <p className="eyebrow" style={{ margin: 0 }}>A month of this</p>
        <h2 id="dl-h">Dates you’d <em>never plan yourselves.</em></h2>
        <Carousel items={PHOTOS} label="Date ideas" />
      </section>


      <section className="stamped" aria-labelledby="st-h">
        <p className="eyebrow" style={{ margin: 0 }}>Every month, a new theme</p>
        <h2 id="st-h">Mallow dresses up. <em>You two just enjoy it.</em></h2>
        <Moments themes={Object.entries(THEMES).map(([id, t]) => ({ id, name: t.name, palette: t.palette }))} />
      </section>

      <section className="story" aria-labelledby="story-h">
        <div className="story-head">
          <p className="eyebrow" style={{ margin: 0 }}>In their words</p>
          <h2 id="story-h" style={{ margin: '4px 0 0' }}>A little marshmallow. <em>A lot of good nights.</em></h2>
          <p className="muted" style={{ margin: '8px 0 0' }}>Stories from people who let Mallow decide.</p>
        </div>
        <QuoteCarousel items={quotes} />
      </section>

      <section className="closer">
        <div>
          <h2 style={{ margin: 0 }}>Next month could already be planned.</h2>
          <p className="muted" style={{ margin: '8px 0 0' }}>3 minutes now, 2 great dates later. Free during the pilot · No card required. After the pilot, $29 for one date or $39 a month for two: <Link href="/pricing">see pricing</Link>.</p>
        </div>
        <Link className="btn" href="/start" data-track="closer">Plan a date <span className="arrow" aria-hidden="true">→</span></Link>
      </section>

      <SiteFooter />
      <VisitCounter />
    </main>
  );
}
