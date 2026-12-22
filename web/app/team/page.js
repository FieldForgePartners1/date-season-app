// Feedback inbox for the Mallow team: /team?key=TEAM_KEY. Shows feedback and only the memories couples chose to share.
import { notFound } from 'next/navigation';
import { teamInbox } from '../../lib/memories.js';
import { teamOk } from '../../lib/team.js';

export const dynamic = 'force-dynamic';
const KIND = { bug: 'Something broke', idea: 'Idea', confusing: 'Confusing', praise: 'Loved it', other: 'Note' };
export const metadata = { title: 'Team inbox · Mallow', robots: { index: false } };

export default async function Team({ searchParams }) {
  const { key } = await searchParams;
  if (!teamOk(key)) notFound();
  const inbox = await teamInbox();
  const all = inbox.flatMap((s) => s.feedback);
  const rated = all.filter((f) => f.rating);
  return (
    <main className="wrap stack">
      <h1>Team inbox</h1>
      <p className="muted">{all.length} notes from {inbox.length} seasons{rated.length ? ` · average ${(rated.reduce((a, f) => a + f.rating, 0) / rated.length).toFixed(1)} of 5` : ''}.</p>
      {all.length > 0 && <div className="row" style={{ gap: 8 }}>{Object.entries(KIND).map(([k, l]) => { const n = all.filter((f) => (f.kind ?? 'other') === k).length; return n ? <span key={k} className="pill">{l}: {n}</span> : null; })}</div>}
      {inbox.length === 0 && <p>Nothing yet.</p>}
      {inbox.map((s) => (
        <section key={s.id} className="card stack">
          <p className="eyebrow" style={{ margin: 0 }}>{s.theme} · {s.area ?? 'no area'} · {s.status}</p>
          <h3 style={{ margin: 0 }}>{s.title}</h3>
          {s.feedback.map((f, i) => (
            <div key={i} className="stop">
              <span className={`pill ${f.kind === 'bug' ? 'bad' : f.kind === 'praise' ? 'ok' : f.kind === 'confusing' ? 'warn' : ''}`}>{KIND[f.kind] ?? 'Note'}</span>{' '}
              {f.rating && <strong>{'♥'.repeat(f.rating) + '♡'.repeat(5 - f.rating)}</strong>} <span className="small muted">{f.from}{f.page ? ` · on ${f.page}` : ''} · {new Date(f.at).toLocaleString('en-US')}</span>
              {f.text && <p className="rich" style={{ margin: '4px 0 0' }}>{f.text}</p>}
            </div>
          ))}
          {s.shared.length > 0 && <div className="mem-grid">{s.shared.map((m) => {
            const src = `/api/team/m/${s.id}/${m.id}?key=${encodeURIComponent(key)}`;
            return <a key={m.id} className="mem" href={src} target="_blank" rel="noreferrer">{m.kind === 'photo' ? <img src={src} alt={m.caption || 'Shared photo'} /> : <video src={`${src}#t=0.1`} preload="metadata" muted />}</a>;
          })}</div>}
        </section>
      ))}
    </main>
  );
}
