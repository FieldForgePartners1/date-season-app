// The Legend of Mallow: the brand story. The words were written and approved by Wes: don't paraphrase them.
// It must never sell a feature that doesn't exist yet: the Memory Jar section keeps "now" and "coming" apart, so move
// a line from COMING to NOW only when the app really does it.
import Link from 'next/link';
import Brand from '../../components/Brand';
import SiteFooter from '../../components/SiteFooter';
import Embers from './Embers';
import HelloMallow from './HelloMallow';
import './legend.css';

const about = 'Mallow was born from a marshmallow nobody ate. The story of a trail of clues, a fire on Christmas Eve, and making time for the people who matter.';
export const metadata = {
  title: 'The Legend of Mallow',
  description: about,
  robots: { index: true, follow: true },
  alternates: { canonical: '/the-legend' }, // resolved against metadataBase in app/layout.js
  openGraph: { title: 'The Legend of Mallow', description: about, url: '/the-legend', type: 'article', images: [{ url: '/the-legend/share.jpg', width: 1200, height: 630, alt: 'Mallow, a small marshmallow in a red scarf, beside a campfire under the stars' }] },
  twitter: { card: 'summary_large_image' },
};

// Every picture has a fixed size, so nothing jumps while it loads. Pictures 1024 wide also come in 640 for phones.
function Art({ name, alt, w = 1024, h = 768, sizes = '100vw', first, className }) {
  const src = `/the-legend/${name}`;
  return (
    <img className={className} src={`${src}.webp`} srcSet={w > 800 ? `${src}-640.webp 640w, ${src}.webp ${w}w` : undefined} sizes={w > 800 ? sizes : undefined}
      alt={alt} width={w} height={h} loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} decoding="async" />
  );
}
const Icon = ({ children }) => <svg className="lg-icon" viewBox="0 0 48 48" aria-hidden="true">{children}</svg>;

const TOGETHER = [
  ['friends', 'Between old friends who hadn’t caught up in years.', 'Two friends in their sixties laughing over one slice of pie and an old photo album'],
  ['siblings', 'Between siblings revisiting their childhood adventures.', 'A grown-up brother and sister fishing off a jetty, feet in the water, him teasing her'],
  ['parent', 'Between parents and children making new memories.', 'A father and his young daughter studying a snail through a magnifying glass', 512, 384],
  ['strangers', 'Between people meeting for the very first time.', 'Two people at a pottery class laughing at their lopsided bowls'],
  ['partners', 'And between partners who had shared a thousand ordinary days but still had a thousand adventures waiting for them.', 'A couple in their seventies on a seaside street, holding a map while she points the other way'],
];

const TRAITS = [
  ['curious', 'Curious', 'There’s always something new to discover.', 'Mallow looking through brass binoculars'],
  ['thoughtful', 'Thoughtful', 'The little details make all the difference.', 'Mallow tying string around a small parcel'],
  ['playful', 'Playful', 'Life is better with a few surprises.', 'Mallow popping out of a cardboard box'],
  ['adventurous', 'Adventurous', 'Great experiences can be found anywhere.', 'Mallow setting off with a satchel and a walking stick'],
  ['warm', 'Warm', 'Everyone deserves meaningful connection.', 'Mallow wrapped in a blanket with a hot drink'],
];

const BELIEFS = [
  ['Make time, not excuses.', 'There will always be something else to do. The people who matter deserve more than whatever time is left over.',
    <><path d="M14 7h20M14 41h20M17 7c0 9 14 11 14 17S17 32 17 41M31 7c0 9-14 11-14 17s14 8 14 17" /><path className="lit" d="M20 38c1-4 7-4 8 0z" /></>],
  ['Connection over perfection.', 'An extraordinary experience doesn’t have to be expensive, elaborate or perfectly planned.',
    <><path d="M9 18h14v14a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5zM25 18h14v14a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5zM9 22H7a4 4 0 0 0 0 8h2M39 22h2a4 4 0 0 1 0 8h-2M4 42h40" /><path className="lit" d="M16 13c-2-3 2-4 0-8M32 13c-2-3 2-4 0-8" /></>],
  ['Stay curious.', 'Sometimes the best adventures are hiding just around the corner.',
    <><circle cx="24" cy="26" r="16" /><path d="M21 5h6v5h-6zM24 14v2M24 36v2M12 26h2M34 26h2" /><path className="lit" d="M31 19l-4.5 9.5L17 33l4.5-9.5z" /></>],
  ['Keep a little mystery.', 'Having something to look forward to is part of the adventure.',
    <><path d="M6 21l18-13 18 13v20H6zM6 21l18 13 18-13" /><path className="lit" d="M24 14l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" /></>],
  ['Collect moments, not things.', 'The best things we take home are often the things we can’t carry.',
    <><path d="M6 14h9l3-5h12l3 5h9v25H6z" /><circle cx="24" cy="26" r="8" /><path className="lit" d="M24 21.5l1.2 3.3 3.3 1.2-3.3 1.2-1.2 3.3-1.2-3.3-3.3-1.2 3.3-1.2z" /></>],
];

const NOW = ['Save photos from your adventures.', 'Upload short video clips.', 'Revisit previous experiences.', 'Contribute to shared memories.'];
const COMING = ['Write personal notes and memories.', 'Record experiences outside of Mallow.', 'Receive a gentle monthly reminder to add your memories.'];

const JOURNEY = [
  ['step-time', 'Make time.', 'Choose when you want to spend time together.', 'A calendar with one day circled'],
  ['step-curious', 'Get curious.', 'Mallow finds something interesting for you to experience.', 'A compass on a folded map'],
  ['step-discover', 'Discover.', <>Receive <b>Mallow’s Hint</b>, or reveal your surprise with <b>The Mallow Reveal</b>.</>, 'A glowing envelope with a note inside'],
  ['step-go', 'Experience.', 'Go somewhere, try something and enjoy the company.', 'Walking boots with two tickets tucked in'],
  ['step-remember', 'Remember.', <>Keep a little piece of the experience in <b>Mallow’s Memory Jar</b>.</>, 'A small jar holding a photograph and stars'],
];

export default function TheLegend() {
  return (
    <main className="lg" id="main">
      <div className="lg-in">
        <header className="topbar">
          <Brand />
          <nav className="topbar-right" aria-label="Main">
            <Link className="signin-link legend-link lg-here" href="/the-legend" aria-current="page">The Legend of Mallow</Link>
            <Link className="btn small ghost top-cta" href="/start">Plan an adventure</Link>
          </nav>
        </header>
      </div>

      <section className="lg-hero" aria-labelledby="lg-title">
        <div className="lg-scene">
          <Art first name="hero" h={576} alt="Mallow, a small marshmallow with floppy ears and a red scarf, sitting beside a campfire under a sky full of stars" />
          <Embers x={895} y={470} blink={[[697, 267, 14, '#d0b6ac'], [749, 262, 13, '#edcfb5']]} />
        </div>
        <div className="lg-in lg-hero-words">
          <p className="eyebrow">Every legend begins somewhere.</p>
          <h1 id="lg-title">The Legend of Mallow</h1>
          <p>Somewhere between busy calendars, everyday routines and the things we keep promising ourselves we’ll do, we forget to make time for the people who matter.</p>
          <p className="lg-strong">Mallow was born to change that.</p>
          <a className="lg-scroll" href="#chapter-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg> Discover the story</a>
        </div>
      </section>

      <section className="lg-in lg-chapter" id="chapter-1" aria-labelledby="c1">
        <div className="lg-words">
          <p className="eyebrow">Chapter I</p>
          <h2 id="c1">A trail of little moments</h2>
          <p className="lg-open">They say Mallow was born from a marshmallow nobody ate.</p>
          <p>One Christmas Eve, a woman followed a trail of handwritten clues through town.</p>
          <p>The first took her to the café where she and her husband used to split a slice of cake, back when two coffees and one dessert were as much of a night out as they could afford.</p>
          <p>Another led her to the stretch of water where they’d once missed the last ferry because neither had noticed the time.</p>
          <p>Each clue brought back a little piece of their story.</p>
        </div>
        <Art className="lg-pic" name="cafe" sizes="(min-width: 900px) 620px, 100vw" alt="A café table on a snowy night: two coffees, one slice of cake with two forks, and a hand-drawn clue. A ferry passes outside the window, and an old ticket marks a page in a notebook." />
      </section>

      <section className="lg-in lg-chapter lg-flip" aria-labelledby="c2">
        <div className="lg-words">
          <p className="eyebrow">Chapter II</p>
          <h2 id="c2">You remembered</h2>
          <p>The final clue was folded into the shape of a little tent.</p>
          <p>Inside, in handwriting she would have known anywhere, it said:</p>
          <blockquote className="lg-note">Come home the long way. I’ll have the fire going.</blockquote>
          <p>She found him outside with a blanket, two sticks and a bag of marshmallows.</p>
          <p>He toasted hers the way she liked it, golden on one side and quite deliberately burnt on the other.</p>
          <p className="lg-open">“You remembered,” she said.</p>
          <p>She could have meant the cake, the ferry or how she liked her marshmallows.</p>
          <p>Perhaps she meant all of it.</p>
        </div>
        <Art className="lg-pic" name="campfire" sizes="(min-width: 900px) 620px, 100vw" alt="A husband and wife wrapped in plaid blankets beside a backyard campfire. He holds out a marshmallow burnt on one side; she is holding the last clue and smiling." />
      </section>

      <section className="lg-born" aria-labelledby="c3">
        <div className="lg-in lg-center">
          <p className="eyebrow">Chapter III</p>
          <h2 id="c3">A little magic</h2>
          <p>As the fire grew quiet, one little marshmallow remained.</p>
          <p>Nobody quite knows what happened next.</p>
          <p>Some say it was the warmth of the fire. Others say it was the warmth of the moment itself.</p>
          <p>But sometime that evening, the little marshmallow came to life.</p>
        </div>
        <div className="lg-scene">
          <Art name="born" h={576} alt="The marshmallow standing on two new feet beside the fire, surprised, as golden embers spiral up around it and become stars" />
          <Embers x={655} y={470} glow={[505, 390]} blink={[[510, 384, 12, '#e4c6ab'], [544, 385, 11, '#fadeb8']]} />
        </div>
        <div className="lg-in lg-center">
          <p className="lg-bornline">And so Mallow was born.</p>
          <p>Not from a grand gesture or an extravagant adventure, but from something much simpler: one person taking the time to make another person feel remembered.</p>
        </div>
      </section>

      <section className="lg-in lg-everyone" aria-labelledby="c4">
        <div className="lg-center">
          <p className="eyebrow">Chapter IV</p>
          <h2 id="c4">A little Mallow for everyone</h2>
          <p>Mallow soon discovered that these little moments existed everywhere.</p>
        </div>
        <ul className="lg-photos">
          {TOGETHER.map(([name, line, alt, w, h]) => (
            <li key={name}><Art name={name} alt={alt} w={w} h={h} sizes="(min-width: 760px) 340px, 90vw" /><p>{line}</p></li>
          ))}
        </ul>
        <div className="lg-center">
          <p>Mallow realised that the magic was never about who you were with.</p>
          <p>It was about choosing to be there.</p>
          <p className="lg-creed">Mallow doesn’t care who you’re spending time with. <em>Mallow cares that you’re making time.</em></p>
        </div>
      </section>

      <section className="lg-in lg-meet" aria-labelledby="meet-h">
        <HelloMallow><Art className="lg-portrait" name="portrait" w={818} h={1024} sizes="(min-width: 900px) 420px, 80vw" alt="" /></HelloMallow>
        <div className="lg-words">
          <p className="eyebrow">Meet Mallow</p>
          <h2 id="meet-h"><span>Small in size.</span> <span>Big on connection.</span></h2>
          <p>Mallow is a curious little adventurer with a soft spot for good company, unexpected discoveries and moments worth remembering.</p>
          <p>Always looking for somewhere new to explore, something interesting to try or a little surprise to brighten someone’s day.</p>
          <p>Mallow takes care of the planning so you can enjoy the experience.</p>
        </div>
        <ul className="lg-traits">
          {TRAITS.map(([name, title, text, alt]) => (
            <li key={name}><Art name={name} alt={alt} w={341} h={342} /><div><h3>{title}</h3><p>{text}</p></div></li>
          ))}
        </ul>
      </section>

      <section className="lg-in lg-believes" aria-labelledby="bel-h">
        <div className="lg-believes-head">
          <p className="eyebrow">What Mallow believes</p>
          <h2 id="bel-h">The little things are the big things.</h2>
        </div>
        <ul>
          {BELIEFS.map(([title, text, icon]) => <li key={title}><Icon>{icon}</Icon><div><h3>{title}</h3><p>{text}</p></div></li>)}
        </ul>
      </section>

      <section className="lg-jar" aria-labelledby="jar-h">
        <div className="lg-in lg-jar-story">
          <Art className="lg-jar-pic" name="jar" w={818} h={1024} sizes="(min-width: 900px) 520px, 100vw" alt="A glass jar glowing on a windowsill at night, full of small photographs, folded notes and golden stars" />
          <div className="lg-words">
            <p className="eyebrow">Every adventure leaves something behind.</p>
            <h2 id="jar-h">Mallow’s Memory Jar</h2>
            <p>As Mallow travelled, collecting adventures along the way, something became clear.</p>
            <p>The most extraordinary things weren’t things at all.</p>
            <p className="lg-open">They were moments.</p>
            <p>A conversation that lasted longer than expected. A wrong turn that became an adventure. A laugh nobody could explain afterwards.</p>
            <p>So Mallow began collecting them in a little jar.</p>
            <p>Not to keep them, but to remind people how much good there was in the time they shared.</p>
            <p>And that is how Mallow’s Memory Jar came to be.</p>
            <p className="lg-strong">Little moments. Lasting memories.</p>
          </div>
        </div>
        <div className="lg-in lg-jar-real">
          <div>
            <h3>What you can keep in it</h3>
            <p>A private digital keepsake for the time you spend together.</p>
            <h4>In every plan you share, today</h4>
            <ul className="lg-can">{NOW.map((x) => <li key={x}>{x}</li>)}</ul>
            <h4>Coming later</h4>
            <ul className="lg-can lg-soon">{COMING.map((x) => <li key={x}>{x}</li>)}</ul>
            <figure className="lg-reminder">
              <figcaption>What the monthly reminder will say</figcaption>
              <p><strong>Before the month slips away...</strong><br />Made some memories worth keeping? Pop a little piece of them into your Memory Jar.</p>
            </figure>
          </div>
          <div className="lg-jar-side">
            <Art className="lg-pic" name="jar-mallow" sizes="(min-width: 900px) 560px, 100vw" alt="Mallow on tiptoe on a stack of books, dropping a photograph into the glowing jar" />
            {/* A still copy of the memories card on a shared plan (components/Memories.js), filled with our own pictures. */}
            <figure className="lg-preview">
              <div className="card">
                <p className="lg-preview-h serif">Your memories</p>
                <p className="small muted">Only people with your links can see these.</p>
                <div className="lg-preview-grid">{['strangers', 'parent', 'siblings', 'friends'].map((n) => <img key={n} src={`/the-legend/${n}${n === 'parent' ? '' : '-640'}.webp`} alt="" width="640" height="480" loading="lazy" decoding="async" />)}</div>
              </div>
              <figcaption>How it looks in a shared plan now, with example pictures.</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="lg-in lg-journey" aria-labelledby="jo-h">
        <h2 id="jo-h"><span>From something to look forward to,</span> <span>to something to remember.</span></h2>
        <ol>
          {JOURNEY.map(([name, title, text, alt]) => <li key={name}><Art name={name} alt={alt} w={341} h={342} /><div><h3>{title}</h3><p>{text}</p></div></li>)}
        </ol>
      </section>

      <section className="lg-end" aria-labelledby="end-h">
        <div className="lg-in lg-end-words">
          <h2 id="end-h">A little Mallow goes a long way.</h2>
          <p>Life moves quickly.</p>
          <p>There will always be another email, another errand and another reason to put things off until next weekend.</p>
          <p>But the moments you make together are the ones that stay.</p>
          <p>Make a little time. Try something different. Bring someone along.</p>
          <p className="lg-strong">Let Mallow take care of the rest.</p>
          <div className="lg-cta">
            <Link className="btn" href="/start">Plan an adventure <span className="arrow" aria-hidden="true">→</span></Link>
            <Link className="btn ghost" href="/">Explore Mallow</Link>
          </div>
        </div>
        <div className="lg-scene"><Art name="horizon" h={576} alt="Mallow from behind, satchel on, looking out at a path that winds past a lake to the rising sun" /></div>
      </section>
      <div className="lg-in"><SiteFooter /></div>
    </main>
  );
}
