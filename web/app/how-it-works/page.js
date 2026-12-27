// How It Works: what someone is signing up for, answered before they have to ask. The home page sparks interest and
// The Legend tells the story; this page's job is certainty. So every line must be something the app does today.
// Clue times come from lib/schedule.js and prices from lib/plans.js, so the page can't drift from the product.
import { publicPage, crumbs } from '../../lib/seo.js';
import JsonLd from '../../components/JsonLd';
import Link from 'next/link';
import { FAMILY_OPEN } from '../../lib/family-open';
import SiteHeader from '../../components/SiteHeader';
import SiteFooter from '../../components/SiteFooter';
import MallowPin from '../../components/MallowPin';
import { scheduleFor } from '../../lib/schedule';
import { KINDS } from '../../lib/cipher';
import { PLANS, DATES_PER_MONTH } from '../../lib/plans';
import { HintDemo, Hint, Reveal } from './HintDemo';
import './how.css';

const about = 'What you tell Mallow, what you get back, who books, what it costs, and how to try a clue yourself.';
export const metadata = publicPage({ path: '/how-it-works', title: 'How It Works · Mallow', share: 'How Mallow works', description: about });

// The example evening: a Saturday, 6 to 10pm. Any Saturday gives the same weekdays and times.
const TZ = 'America/Chicago';
const at = (d) => {
  const day = d.toLocaleDateString('en-US', { weekday: 'long', timeZone: TZ });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).replace(':00', '').replace(/\s/g, '').toLowerCase();
  return `${day}, ${time}`;
};
const s = scheduleFor('2026-06-06', '18:00', TZ);
const EXAMPLE = {
  answer: 'GOLF',
  clues: [
    { name: 'Coded message', when: at(s.code), text: KINDS.keypad.make('GOLF'), code: true },
    { name: 'Riddle', when: at(s.riddle), text: 'I have eighteen holes and nobody wants them mended.' },
    { name: 'Easy clue', when: at(s.easy), text: 'Tiny course, big grudges. Mind the windmill.' },
  ],
  stops: [
    ['6:15pm', 'Indoor mini golf', 'Loser explains the rules to the next group.'],
    ['7:45pm', 'Tacos, four minutes away', 'Order one thing neither of you can pronounce.'],
  ],
};

const ANSWERS = [['Where', 'Your town, up to 25 min away'], ['When', 'Saturday, 6 to 10pm'], ['Budget', '$50–$120 for two'], ['Happy to pay for', 'Games, restaurants'], ['Avoid', 'Seafood, heights']];
const CHECKS = ['Picked to fit your tastes', 'Open on Saturday evening', 'Well reviewed', 'Close to the next stop', 'Inside your budget', 'Clues customized for who you’re with'];

const WHO = [
  ['Couples', 'Romantic or just playful. You choose how flirty the clues get.', '/start?for=night'],
  ['Friends', 'Two of you, or a group of 4 to 6 with a link each. Strictly platonic.', '/start?for=friends'],
  ['First dates', 'One public place for about an hour. Nobody shares their address.', '/meet'],
  ['Family', 'Two to six of you, planned around the youngest. Every clue stays platonic.', '/start?for=family'],
  ['Someone you’ve missed', 'Give Mallow your old inside jokes. They turn up in the riddles.', '/start'],
];

const CONTROL = [
  ['What if it costs too much?', 'You set the budget first, anywhere from free to $120 and up. Mallow plans to fit it.'],
  ['What if I don’t like the plan?', 'You see it before anyone else does. Swap a stop, change the time or have the whole date planned again.'],
  ['What if it rains?', 'Mallow checks the forecast in the week before. If rain lands on an outdoor stop, your plan page says so, and you can swap it or re-plan before the first clue goes out.'],
  ['What do we wear?', 'In the week before, the clue page says what to wear for the weather and for what you’ll be doing: sturdy shoes, clothes that can get messy, something dressier. It never says why.'],
  ['How far will we have to go?', 'As far as you say: 10 to 45 minutes. A longer day trip only happens if you allow one.'],
  ['What if our plans change?', 'Move a date to another day, or drop it. Once its first clue is out, that date is set.'],
  ['What if we can’t solve it?', 'On the day, once the last clue is out, tap “just tell us where we’re going.” If you do nothing, your first stop still opens 90 minutes before you start.'],
  ['What if a stop is closed?', 'Tap “Closed, or a change of plan?” to find another place nearby, skip to the next stop or see the whole plan.'],
  ['Who makes the reservations?', 'You do. Mallow lists what to reserve. Or pick “Surprise us both”: nobody sees the plan ahead, the places are free, and there’s nothing to book.'],
];

const price = (id) => `$${PLANS.find((p) => p.id === id).price}`;
const FAQ = [
  ['What does Mallow cost?', <>Nothing during the pilot, and we don’t ask for a card. After it, one date is {price('single')} and {DATES_PER_MONTH} dates a month are {price('monthly')}. A spot for a first date is {price('meet')}. <Link href="/pricing">See every price</Link>.</>],
  ['Does that include dinner and tickets?', 'No. You pay the places directly, inside the budget you set.'],
  ['Do we need accounts?', 'No. You each open a private link. Add your email if you’d like to find your plans again on another phone.'],
  ['Can we both have a say?', <>One of you answers the questions for a plan, so ask the other what to put. To choose together, use <Link href="/meet">Pick a spot</Link>: you each say what you’re in the mood for.</>],
  ['Can I use it when I’m traveling?', 'Yes, anywhere in the US. Enter the town or ZIP code you’ll be in.'],
  ['What happens to our photos?', 'We keep them until you delete the photo or the plan. Then they’re gone for good: there’s no backup, so save the ones you love to your phone.'],
];

const Arrow = () => <span className="arrow" aria-hidden="true">→</span>;

export default function HowItWorks() {
  return (
    <main className="wrap wide hw" id="main">
      <JsonLd data={crumbs('/how-it-works', 'How It Works')} />
      <SiteHeader here="/how-it-works" />

      <section className="hw-hero" aria-labelledby="hw-h">
        <div>
          <h1 id="hw-h">Less planning. <em>More living.</em></h1>
          <p className="lede">You make the time. Mallow makes the plan, from real places near you, and turns it into a surprise.</p>
          <div className="hw-cta">
            <Link className="btn" href="/start?dates=1">Plan a date <Arrow /></Link>
            <a className="hw-try" href="#hint">Try a clue first</a>
          </div>
          <p className="small muted">About 3 minutes. Free during the pilot, no card.</p>
        </div>
        <img src="/how-it-works/planning.webp" srcSet="/how-it-works/planning-640.webp 640w, /how-it-works/planning.webp 920w" sizes="(min-width: 860px) 560px, 92vw"
          width="920" height="672" fetchPriority="high" alt="Mallow sitting on a desk with a red pencil, a map with a dotted route, a calendar with one day circled and a sealed envelope" />
      </section>

      <section aria-labelledby="ways-h">
        <h2 id="ways-h">A whole month, or <em>just Saturday.</em></h2>
        <div className="hw-ways">
          <div>
            <h3>Plan your month</h3>
            <p>For people who keep saying “we should do something soon.”</p>
            <ul>
              <li>Offer up to 4 days you’re free</li>
              <li>Mallow plans the best {DATES_PER_MONTH}</li>
              <li>Both go on your calendars</li>
            </ul>
            <Link href="/start?dates=month">Plan a month <Arrow /></Link>
          </div>
          <div>
            <h3>Plan something spontaneous</h3>
            <p>For a free day and no idea what to do with it.</p>
            <ul>
              <li>Pick the day, the hours and the budget</li>
              <li>Your plan is ready in about 2 minutes</li>
              <li>Send the clues, or keep it as your own idea</li>
            </ul>
            <Link href="/start?dates=1">Plan one date <Arrow /></Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="steps-h">
        <div className="hw-head">
          <h2 id="steps-h">One Saturday, <em>start to finish.</em></h2>
          <p className="muted">An example evening, so you can see what each step looks like. The clue is yours to solve.</p>
        </div>
        <HintDemo example={EXAMPLE}>
          <ol className="hw-steps">
            <li>
              <div><h3>Tell Mallow a little</h3><p>Where, when, how much, and what to steer clear of.</p></div>
              <dl className="card hw-answers">{ANSWERS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            </li>
            <li>
              <div><h3>Mallow does the planning</h3><p>Mallow checks every stop before you see it. Then make it yours: swap a stop, or ask for a new clue.</p></div>
              <div className="card"><p className="hw-checked">Mallow’s curated experience</p><ul className="hw-checks">{CHECKS.map((c) => <li key={c}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{c}</li>)}</ul></div>
            </li>
            <li id="hint">
              <div><h3>Get a little hint</h3><p>You know the plan. They get <b>Mallow’s Hint</b>: three clues, each easier than the last.</p></div>
              <Hint />
            </li>
            <li>
              <div><h3>Discover where you’re going</h3><p><b>The Mallow Reveal</b> opens your first stop, with directions and one thing to do there. The next stop stays sealed until you ask for it.</p></div>
              <Reveal />
            </li>
            <li>
              <div><h3>Keep a little of it</h3><p>Photos and short videos go in <b>Mallow’s Memory Jar</b>. Only people with your links can see them, until you share one to Instagram, Snapchat or Facebook.</p></div>
              <div className="hw-photos" aria-hidden="true">
                {[['friends', 'scarf'], ['strangers', 'party'], ['siblings', 'sunny']].map(([n, c]) => (
                  <div key={n}><img src={`/the-legend/${n}-640.webp`} alt="" width="640" height="480" loading="lazy" decoding="async" /><MallowPin costume={c} /></div>
                ))}
              </div>
            </li>
          </ol>
        </HintDemo>
      </section>

      <section aria-labelledby="who-h">
        <h2 id="who-h">Made for <em>whoever matters to you.</em></h2>
        <ul className="hw-who">
          {WHO.map(([who, what, href]) => who === 'Family' && !FAMILY_OPEN ? <li key={who}><div><strong className="serif">{who}</strong><span>Coming soon</span></div></li> : <li key={who}><Link href={href}><strong className="serif">{who}</strong><span>{what}</span><Arrow /></Link></li>)}
        </ul>
      </section>

      <section aria-labelledby="ctl-h">
        <div className="hw-head">
          <h2 id="ctl-h">The place is a surprise. <em>Nothing else is.</em></h2>
          <p className="muted">Whoever plans sees everything and can change it, unless you ask to be surprised too.</p>
        </div>
        <dl className="hw-control">
          {CONTROL.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
        </dl>
      </section>

      <section className="hw-faq" aria-labelledby="faq-h">
        <h2 id="faq-h">Before you <em>say yes.</em></h2>
        <div>{FAQ.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>

      <section className="closer">
        <div>
          <h2 style={{ margin: 0 }}>Your next great memory is waiting.</h2>
          <p className="muted" style={{ margin: '8px 0 0' }}>Make a little time. Bring someone along. Mallow has the planning covered.</p>
        </div>
        <Link className="btn" href="/start?dates=1">Plan a date <Arrow /></Link>
      </section>
      <SiteFooter />
    </main>
  );
}
