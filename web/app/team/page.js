// Feedback inbox for the Mallow team: /team?key=TEAM_KEY. Shows feedback and only the memories couples chose to share.
import { notFound } from 'next/navigation';
import { teamInbox, signupStats, planStats } from '../../lib/memories.js';
import { funnel } from '../../lib/meet.js';
import { visitStats } from '../../lib/visits.js';
import { TeamBrowser } from '../../components/Visit';
import { backupStatus } from '../../lib/backup.js';
import { teamOk } from '../../lib/team.js';
import QuoteApprove from './QuoteApprove';

export const dynamic = 'force-dynamic';
const KIND = { bug: 'Something broke', idea: 'Idea', confusing: 'Confusing', praise: 'Loved it', other: 'Note' };
const BUYER = { 'me-for-partner': 'Mine, for my partner', together: 'Decided together', friends: 'For friends', family: 'For family', gift: 'A gift' };
export const metadata = { title: 'Team inbox · Mallow', robots: { index: false } };

export default async function Team({ searchParams }) {
  const { key } = await searchParams;
  if (!teamOk(key)) notFound();
  const [inbox, stats, plans, meets, home, backup] = await Promise.all([teamInbox(), signupStats(), planStats(), funnel(), visitStats().catch((e) => { console.error('visits:', e.message); return null; }), backupStatus().catch(() => ({ on: true, failed: true }))]);
  const all = inbox.flatMap((s) => s.feedback);
  const rated = all.filter((f) => f.rating);
  return (
    <main id="main" className="wrap stack">
      <h1>Team inbox</h1>
      <TeamBrowser />
      <section className="card stack" aria-labelledby="home-h">
        <h2 id="home-h" style={{ margin: 0 }}>Homepage, last 30 days</h2>
        {!home && <p className="pill bad" role="alert">Couldn’t read the counts. Try again.</p>}
        {home && <>
          <p style={{ margin: 0 }}><strong>{home.views}</strong> visits · <strong>{home.clicked}</strong> clicked through · <strong>{home.finished}</strong> made a plan or a spot link</p>
          <table className="small visits">
            <thead><tr><th scope="col">Where they clicked</th><th scope="col">Visits</th><th scope="col">Finished</th></tr></thead>
            <tbody>{home.routes.map((r) => <tr key={r.id}><th scope="row">{r.label}</th><td>{r.clicks}</td><td>{r.finished}</td></tr>)}</tbody>
          </table>
          <p className="small muted" style={{ margin: 0 }}>One visit can click more than one link. Browsers that have opened this page aren’t counted.</p>
        </>}
      </section>
      <section className="card stack" aria-labelledby="plans-h">
        <h2 id="plans-h" style={{ margin: 0 }}>Plan picks (pricing test): {plans.total}</h2>
        <div className="row" style={{ gap: 8 }}>{Object.entries(plans.picks).sort((a, b) => b[1] - a[1]).map(([k, n]) => <span key={k} className="pill">{k}: {n}</span>)}{plans.total === 0 && <span className="small muted">No picks yet.</span>}</div>
      </section>
      <section className="card stack" aria-labelledby="meet-h">
        <h2 id="meet-h" style={{ margin: 0 }}>Pick a spot for us</h2>
        <p style={{ margin: 0 }}><strong>{meets.prefs ? Math.round((100 * meets.met) / meets.prefs) : 0}%</strong> of pairs who both shared preferences said they met ({meets.met} of {meets.prefs}). Self-reported, so a floor.</p>
        <p style={{ margin: 0 }}>Kept to themselves: <strong>{meets['solo-created']}</strong> picks, {meets['solo-both']} chose a spot, {meets['solo-met']} said they met. Sent a link: <strong>{meets.created}</strong>.</p>
        <p style={{ margin: 0 }}>How’s Mallow: <strong>{meets.ratings.length ? (meets.ratings.reduce((x, y) => x + y, 0) / meets.ratings.length).toFixed(1) : '–'}</strong> / 5 from {meets.ratings.length} {meets.ratings.length === 1 ? 'answer' : 'answers'}</p>
        {meets.comments.slice(0, 20).map((c) => <p key={c.at} className="small" style={{ margin: 0 }}><span className="pill">{c.rating}/5{c.met === false ? ' · didn’t meet' : ''}</span> {c.text}</p>)}
        <div className="row" style={{ gap: 8 }}>{[['created', 'Links made'], ['prefs', 'They joined'], ['shown', 'Saw a pick'], ['replaced', 'Asked for another'], ['both', 'Both said yes'], ['remind', 'Asked for a reminder'], ['reminded', 'Reminder sent'], ['met', 'Met'], ['survey', 'Answered survey'], ['next', 'Started a month']].map(([k, l]) => <span key={k} className="pill">{l}: {meets[k]}</span>)}</div>
      </section>
      <section className="card stack" aria-labelledby="who-h">
        <h2 id="who-h" style={{ margin: 0 }}>Signups: {stats.total}</h2>
        {[['Whose idea was this?', stats.buyer, BUYER], ['How they plan', stats.mode, {}], ['Kind of dates', stats.vibe, {}]].map(([t, m, names]) => (
          <div key={t}><p className="small muted" style={{ margin: '0 0 6px' }}>{t}</p>
            <div className="row" style={{ gap: 8 }}>{Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => <span key={k} className="pill">{names[k] ?? k}: {n}</span>)}</div></div>
        ))}
      </section>
      <p className="muted">{!backup.on ? 'Plan backups are off.' : backup.failed ? 'Could not check the plan backups.' : backup.last ? `Plan backups: ${backup.plans} plans, last copied ${new Date(backup.last).toLocaleString('en-US', { timeZone: 'America/Chicago' })} Central.` : 'Plan backups are on. No copy yet.'}</p>
      <p className="muted">{all.length} notes from {inbox.length} plans{rated.length ? ` · average ${(rated.reduce((a, f) => a + f.rating, 0) / rated.length).toFixed(1)} of 5` : ''}.</p>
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
              {f.fix && <p className="small muted" style={{ margin: '4px 0 0' }}>To fix: {f.fix}</p>}
              {f.quote?.ok && <QuoteApprove teamKey={key} sid={s.id} at={f.at} approved={!!f.quote.approved} who={[f.quote.name || 'A pilot couple', f.quote.town].filter(Boolean).join(', ')} />}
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
