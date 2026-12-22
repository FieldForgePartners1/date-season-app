'use client';
// The toast-o-meter: points toast Mallow from fresh-out-the-bag to campfire legend. Shows the level,
// the whole ladder, what gets you to the next level, and where every point came from, per date.
import { RANKS, rankFor } from '../lib/ranks';

// Marshmallow, from raw to well toasted: one color per level.
const TOAST = ['#FFFFFF', '#FBE7C6', '#F2C46D', '#C98A3D', '#8A5426'];
const STAGE = { cipher: 'coded message', cryptic: 'riddle', easy: 'easy clue', revealed: 'given away' };
const day = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

// The best next move, in plain words, from what's still open.
function tip(breakdown, n) {
  const open = breakdown.find((b) => b.stage == null);
  if (open) return `Crack ${day(open.date)}’s clue early: the coded message is worth the most.`;
  const ch = breakdown.find((b) => b.challengesDone < b.challengesTotal);
  if (ch) return `Finish the challenges from ${day(ch.date)} (${ch.challengesTotal - ch.challengesDone} left).`;
  return `Every ${n.one} is done. Mallow is proud.`;
}

export default function ToastMeter({ points, max, breakdown = [], n = { one: 'date', many: 'dates', One: 'Date' }, open = false }) {
  const r = rankFor(points, max);
  return (
    <div className="toast-meter" aria-label={`Toast level: ${r.name}, ${points} of ${max} points`}>
      <div className="tm-head">
        <span className="tm-mallow" style={{ '--toast': TOAST[r.index] }} aria-hidden="true">{r.emoji}</span>
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>Toast level</p>
          <p className="tm-name">{r.name}</p>
          <p className="small muted" style={{ margin: 0 }}>{r.line} <b>{points}</b> of {max} points.</p>
        </div>
      </div>
      <ol className="tm-ladder" aria-label="All toast levels">
        {RANKS.map((x, i) => (
          <li key={x.name} data-state={i < r.index ? 'past' : i === r.index ? 'now' : 'next'} style={{ '--toast': TOAST[i] }}>
            <i aria-hidden="true">{i === r.index + 1 && <b style={{ width: `${r.pct}%` }} />}</i>
            <span>{x.name}</span>
          </li>
        ))}
      </ol>
      <p className="small" style={{ margin: 0 }}>
        {r.next ? <><strong>{r.toNext} pts to {r.next.name}.</strong> {tip(breakdown, n)}</> : <strong>Top of the campfire. It doesn’t get toastier than this.</strong>}
      </p>
      {breakdown.length > 0 && (
        <details open={open}>
          <summary className="small">Where the points came from</summary>
          <table className="tm-table small">
            <thead><tr><th scope="col">{n.One}</th><th scope="col">Clue</th><th scope="col">Challenges</th><th scope="col">Guess-offs</th><th scope="col">Total</th></tr></thead>
            <tbody>{breakdown.map((b) => (
              <tr key={b.date}>
                <th scope="row">{day(b.date)}</th>
                <td>{b.stage ? <>{b.clue} <span className="muted">({STAGE[b.stage] ?? 'solved'})</span></> : <span className="muted">not yet</span>}</td>
                <td>{b.challenges} <span className="muted">({b.challengesDone}/{b.challengesTotal})</span></td>
                <td>{b.guess}</td>
                <td><b>{b.total}</b></td>
              </tr>
            ))}</tbody>
          </table>
        </details>
      )}
    </div>
  );
}
