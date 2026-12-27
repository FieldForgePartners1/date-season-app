// "What brings you to Mallow?": each card opens the right flow with its answers already filled in
// (/start?for=..., read in StartWizard), so nobody is asked the same thing twice.
import Link from 'next/link';
import { FAMILY_OPEN } from '../lib/family-open';

const REASONS = [
  ['card-first', '/meet', '📍', 'It’s a first date', 'We matched. Now where do we meet?', 'Mallow picks the spot. Suggest it yourself, or choose together.'],
  ['card-surprise', '/start?for=surprise', '💌', 'It’s a surprise', 'I want to plan something. I just never know what.', 'You see the plan. They get the clues.'],
  ['card-night', '/start?for=night', '❤️', 'We need a date night', 'We used to go on adventures. Now we go to Costco.', 'New dates each month, on both your calendars.'],
  ['card-family', '/start?for=family', '🧦', 'It’s for family', 'Same house, and we never do anything together.', 'Siblings, parents, kids. 2 to 6 of you, planned around the youngest.'],
  ['card-friends', '/start?for=friends', '🎲', 'It’s for friends', 'The group chat has been deciding since March.', 'Two of you, or a group of 4 to 6. Strictly platonic.'],
];

export default function Reasons() {
  return (
    <section className="reasons" aria-labelledby="rs-h">
      <p className="eyebrow" style={{ margin: 0 }}>Sound familiar?</p>
      <h2 id="rs-h">What brings you to <em>Mallow?</em></h2>
      <ul>
        {REASONS.map(([id, href, icon, title, said, what]) => (id === 'card-family' && !FAMILY_OPEN ? (
          <li key={id}>
            <div className="reason soon">
              <span className="reason-said serif">“{said}”</span>
              <strong><span aria-hidden="true">{icon}</span> {title}</strong>
              <span className="small muted">Coming soon</span>
            </div>
          </li>
        ) : (
          <li key={id}>
            <Link className="reason" href={href} data-track={id}>
              <span className="reason-said serif">“{said}”</span>
              <strong><span aria-hidden="true">{icon}</span> {title} <span className="arrow" aria-hidden="true">→</span></strong>
              <span className="small muted">{what}</span>
            </Link>
          </li>
        )))}
      </ul>
      <Link className="small gift-link" href="/start?dates=4&gift=1" data-track="gift">🎁 Or gift a date package to someone</Link>
    </section>
  );
}
