'use client';
// One date on the planner page: a one-line summary that opens into editable sections.
// One editor at a time; every save goes through the server's checks and comes back with a reason if it fails.
import { useEffect, useRef, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';

const fmtShort = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const fmtLong = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
import { t12, when, releases } from '../lib/scheduleText';
import { planTasks } from '../lib/tasks';
import { budgetLabel } from '../lib/labels';
export { t12 };
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const todayIso = () => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function linkify(text) {
  return text.split(/(https?:\/\/\S+)/g).map((p, i) => (/^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer">link</a> : p));
}

// Long text cut to a few lines; "more" appears only when something is actually hidden.
function Clamp({ children, lines = 2, className = '' }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const check = () => setCut(el.scrollHeight > el.clientHeight + 2);
    check(); const ro = new ResizeObserver(check); ro.observe(el); return () => ro.disconnect();
  }, [children, open]);
  return (
    <div className={className}>
      <p ref={ref} className="clamp" data-clamped={!open || undefined} style={open ? undefined : { WebkitLineClamp: lines }}>{children}</p>
      {(cut || open) && <button type="button" className="clamp-more" onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Read more'}</button>}
    </div>
  );
}

export default function PlannerDate({ d, w, n = { one: 'date', many: 'dates' }, tz, budget, surprised, kept, canRewrite, onEdit, onDismissWeather, defaultOpen, show, fixing, paused, live }) {
  const warn = w?.issue && !w.dismissed ? w.issue : null;
  const [open, setOpen] = useState(defaultOpen);
  const [replan, setReplan] = useState(false);
  const card = useRef(null);
  // Something above the list pointed here: open, and bring it into view.
  useEffect(() => { if (!show) return; setOpen(true); const t = setTimeout(() => card.current?.scrollIntoView({ block: 'start' }), 30); return () => clearTimeout(t); }, [show]);
  const [editing, setEditing] = useState(null); // 'time' | 'move' | 'puzzle' | 'teaser' | `swap:i` | `note:i` | 'book'
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState([]);
  const locked = !!d.locked || paused; // nothing changes while a fix is running

  const start = (key, initial = {}) => { setEditing(key); setForm(initial); setErrors([]); };
  const cancel = () => { setEditing(null); setErrors([]); };
  // keepOpen: one of several saves in the same editor, which closes it once they have all gone through.
  async function run(edit, label, keepOpen = false) {
    setBusy(label); setErrors([]);
    const r = await onEdit({ date: d.date, ...edit });
    setBusy('');
    if (!r.ok) setErrors(r.errors ?? ['Something went wrong.']); else if (!keepOpen) setEditing(null);
    return r;
  }

  const tried = d.fix?.outcome === 'failed';
  // Offered once the automatic fix has failed. A shared plan is never fixed on its own, so there it's offered at once.
  const canAccept = !d.ok && !locked && !fixing && (tried || live) && (d.canOverride === 'use' || (d.canOverride === 'farther' && canRewrite));

  const len = d.start && d.end ? mins(d.end) - mins(d.start) : 240;
  const startTimes = [];
  for (let m = 7 * 60; m + len <= 23 * 60 + 30; m += 30) startTimes.push(hhmm(m));
  const todo = planTasks({ bookingTasks: d.bookingTasks ?? [], prepTasks: d.prepTasks ?? [], stops: d.stops ?? [], date: d.date });
  const tasks = todo.reserve.length + todo.prep.length;

  const Actions = ({ children }) => <div className="row" style={{ gap: 8, marginTop: 10 }}>{children}</div>;
  const errorBox = errors.length > 0 && <div className="error small" role="alert">{errors.map((e) => <div key={e}>{e}</div>)}</div>;
  // The error sits with the button that caused it, and what they typed stays in the box.
  const SaveCancel = ({ onSave, label = 'Save', disabled }) => (
    <Actions>
      {errorBox && <div style={{ flex: '1 0 100%' }}>{errorBox}</div>}
      <button type="button" className="btn small" onClick={onSave} disabled={!!busy || disabled}>{busy || label}</button>
      <button type="button" className="btn ghost small" onClick={cancel} disabled={!!busy}>Cancel</button>
    </Actions>
  );
  const Edit = ({ k, init, children = 'Edit' }) => !locked && editing !== k && <button type="button" className="linkish small" onClick={() => start(k, init)}>{children}</button>;

  return (
    <article ref={card} className={`pdate ${open ? 'open' : ''} ${d.ok ? '' : 'bad'}`}>
      <button type="button" className="pdate-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="pdate-when"><strong>{fmtShort(d.date)}</strong><span className="muted">{t12(d.start)}–{t12(d.end)}</span></span>
        <span className="pdate-title">{d.template}</span>
        <span className="pdate-tags">
          {fixing && <span className="pill warn">Fixing…</span>}
          {d.override && <span className="pill warn">Your call</span>}
          {!d.ok && !fixing && <span className="pill bad">{d.unplanned ? 'No plan yet' : 'Needs a fix'}</span>}
          {warn && <span className="pill warn">{warn.kind === 'wet' ? 'Rain likely' : warn.kind === 'hot' ? 'Very hot' : 'Freezing'}</span>}
          {!warn && w?.forecast && <span className="pill">{w.forecast.lowF}–{w.forecast.highF}°F{w.forecast.wet ? ', wet' : ''}</span>}
          {!!d.locked && <span className="pill">{d.solved ? 'Solved' : 'Opened'}</span>}
          {!locked && d.ok && tasks > 0 && <span className="pill warn">{todo.reserve[0]?.label ?? 'Prep at home'}{tasks > 1 ? ` +${tasks - 1}` : ''}</span>}
          {d.farTrip && <span className="pill">Day trip</span>}
        </span>
        <span className="chev" aria-hidden="true">›</span>
      </button>

      {open && (
        <div className="pdate-body">
          {warn && (
            <section className="psec weather" aria-label="Weather warning">
              <p style={{ margin: 0 }}><strong>{warn.text}</strong> <span className="muted">({w.forecast.lowF}–{w.forecast.highF}°F, {w.daysAhead === 0 ? 'today' : w.daysAhead === 1 ? 'tomorrow' : `in ${w.daysAhead} days`}).</span>{' '}
                {surprised || !w.outdoor[0]?.name ? `Part of this ${n.one} is outdoors.` : `${w.outdoor.map((o) => o.name).join(' and ')} ${w.outdoor.length > 1 ? 'are' : 'is'} outdoors.`}</p>
              {w.locked
                ? <p className="small muted" style={{ margin: '6px 0 0' }}>Its clue is already out, so the plan can’t change now. A nudge to bring a jacket or umbrella might be wise.</p>
                : <div className="row" style={{ gap: 8, marginTop: 10 }}>
                    {!surprised && w.outdoor.filter((o) => o.swapTo).map((o) => (
                      <button key={o.i} type="button" className="btn small ghost" disabled={!!busy} onClick={() => run({ kind: 'swap', stop: o.i, venueId: o.swapTo.key }, 'Checking…')}>Swap to {o.swapTo.name}</button>
                    ))}
                    {canRewrite && <button type="button" className="btn small ghost" disabled={!!busy} onClick={() => run({ kind: 'move', newDate: d.date }, 'Re-planning for the weather… about a minute')}>Re-plan for the weather</button>}
                    <button type="button" className="linkish small" disabled={!!busy} onClick={() => onDismissWeather?.(d.date, warn.kind)}>Keep it as planned</button>
                  </div>}
              {busy && <p className="small muted" style={{ margin: '8px 0 0' }}>{busy}</p>}
            </section>
          )}
          {fixing && <p className="note" role="status" style={{ marginTop: 0, borderTop: 0, paddingTop: 0 }}>{d.unplanned ? <><strong>I’m looking again.</strong> The first look found nothing good enough open near you.</> : <><strong>I’m planning this one again.</strong> The first plan didn’t pass: {d.errors.join(' ')}</>}</p>}
          {d.ok && !live && d.fix?.outcome === 'fixed' && <p className="note" style={{ marginTop: 0, borderTop: 0, paddingTop: 0 }}><strong>I fixed this one.</strong> The first plan didn’t pass: {d.fix.why.join(' ')}</p>}
          {d.override && <p className="note" style={{ marginTop: 0, borderTop: 0, paddingTop: 0 }}>
            {d.override.farther ? <><strong>You agreed to a longer drive:</strong> “{d.override.reason}”</> : <><strong>You’re using this one anyway:</strong> “{d.override.reason}” What didn’t pass: {d.override.accepted.join(' ')} {!locked && <button type="button" className="linkish small" disabled={!!busy} onClick={() => run({ kind: 'unoverride' }, 'Undoing…')}>Undo</button>}</>}</p>}
          {d.unplanned && !fixing && <div className="error small"><strong>{d.errors[0]}</strong> {!canRewrite ? `Remove this ${n.one} for now.` : len > 90 ? 'Try an earlier start or another day.' : 'Try another time or day.'}</div>}
          {!d.unplanned && !d.ok && !fixing && d.errors.length > 0 && <div className="error small"><strong>{tried ? 'I planned this again and it still didn’t pass.' : kept ? 'Needs a fix before you can use it.' : 'Needs a fix before it can be shared.'}</strong> {d.errors.join(' ')}{!d.canOverride && ' This check can’t be skipped, so re-plan or remove it.'}</div>}
          {canAccept && (editing === 'override' ? (
            <div className="peditor">
              <label htmlFor={`why-${d.date}`}>{d.unplanned ? 'Why is a longer drive OK?' : 'Why is this OK?'}</label>
              <input id={`why-${d.date}`} maxLength={200} value={form.reason ?? ''} onChange={(e) => setForm({ reason: e.target.value })} aria-describedby={`why-help-${d.date}`} />
              <p id={`why-help-${d.date}`} className="small muted" style={{ margin: '6px 0 0' }}>{d.unplanned ? 'Like “We don’t mind driving”. I look about 15 minutes farther out. Takes about a minute.' : `Like “I called and they’re open late”. Only you see it.${live && !kept ? ` The ${n.one} goes on their page straight away.` : ''}`}</p>
              <SaveCancel label={d.unplanned ? 'Look farther away' : 'Use it anyway'} onSave={() => run({ kind: 'override', reason: form.reason }, d.unplanned ? 'Looking… about a minute' : 'Saving…')} disabled={(form.reason ?? '').trim().length < 3} />
            </div>
          ) : <p style={{ margin: 0 }}><button type="button" className="btn ghost small" disabled={!!busy} onClick={() => start('override', { reason: '' })}>{d.unplanned ? 'Look farther away' : 'Use it anyway'}</button></p>)}
          {!!d.locked && <p className="note" style={{ marginTop: 0 }}>{d.locked}</p>}
          {!editing && errorBox}

          {/* When */}
          <section className="psec box when">
            <div className="psec-head"><h4>When</h4><span className="row" style={{ gap: 14 }}><Edit k="time" init={{ start: d.start }}>Change time</Edit><Edit k="move" init={{ newDate: '' }}>Move day</Edit></span></div>
            <p style={{ margin: 0 }}>{fmtLong(d.date)}, {t12(d.start)} to {t12(d.end)}</p>
            {budget && <p className="small muted" style={{ margin: '4px 0 0' }}>Your budget: <strong>{budgetLabel(budget)}</strong> for two, at the places.</p>}
            {d.dress && <p className="small muted" style={{ margin: '4px 0 0' }}>What to wear: {d.dress}{!kept && ' Their page says this too, in the week before.'}</p>}
            {d.times && !kept && !d.unplanned && <ul className="release-list small">{releases(d).map((r) => <li key={r.key}><span>{r.label}</span> <b>{when(r.at, tz)}{r.from && <small className="muted">or from {when(r.from, tz).split(' · ')[1]}, once the clue is solved</small>}</b></li>)}
              {d.morning && <li className="muted">Morning date: the riddle goes out the evening before.</li>}</ul>}
            {editing === 'time' && (
              <div className="peditor">
                <label htmlFor={`st-${d.date}`}>Start at</label>
                <select id={`st-${d.date}`} value={form.start} onChange={(e) => setForm({ start: e.target.value })}>
                  {startTimes.map((t) => <option key={t} value={t}>{t12(t)} to {t12(hhmm(mins(t) + len))}</option>)}
                </select>
                <p className="small muted" style={{ margin: '6px 0 0' }}>{d.unplanned ? 'I look for places open at the new time. Takes about a minute.' : 'Every stop moves with it. We check opening hours again before saving.'}</p>
                <SaveCancel onSave={() => run({ kind: 'time', start: form.start }, d.unplanned ? 'Planning… about a minute' : 'Checking…')} disabled={form.start === d.start} />
              </div>
            )}
            {editing === 'move' && (
              <div className="peditor">
                <label htmlFor={`mv-${d.date}`}>New day</label>
                <input id={`mv-${d.date}`} type="date" min={todayIso()} value={form.newDate} onChange={(e) => setForm({ newDate: e.target.value })} />
                <p className="small muted" style={{ margin: '6px 0 0' }}>Places that are open that day are found again, and {surprised ? `the ${n.one} is re-planned` : kept ? 'you get new stops' : 'you get new stops and a new clue'}. Takes about a minute.</p>
                <SaveCancel label="Move and re-plan" onSave={() => run({ kind: 'move', newDate: form.newDate }, 'Re-planning… about a minute')} disabled={!form.newDate} />
              </div>
            )}
          </section>

          {!surprised && d.teaser !== undefined && <>
            {/* Puzzle. A kept plan has no use for it, unless its wording is what needs the fix. */}
            {(!kept || !d.ok) && <section className="psec box puzzle">
              <div className="psec-head"><h4>The puzzle</h4>
                <span className="row" style={{ gap: 14 }}>
                  <Edit k="puzzle" init={{ teaser: d.teaser, clue: d.clue, hint: d.hint, keyword: d.keyword }}>Edit words</Edit>
                  {!locked && canRewrite && <button type="button" className="linkish small" disabled={!!busy} onClick={() => run({ kind: 'rewrite' }, 'Writing…')}>{busy === 'Writing…' ? 'Writing…' : 'Write a new one'}</button>}
                </span>
              </div>
              {d.teaserMayBeStale && !locked && <p className="note" style={{ marginTop: 0 }}>You swapped a stop. Check the teaser and the booking list don’t still point at the old place.</p>}
              {editing === 'puzzle' ? (
                <div className="peditor stack" style={{ gap: 10 }}>
                  {[['teaser', 'Teaser (what they see first)', 3], ['clue', 'Riddle (opens on the schedule above)', 3], ['hint', d.times?.easy ? 'Easy clue (the last and easiest step)' : 'Hint (costs them 2 points)', 2]].map(([k, l, rows]) => (
                    <div key={k}><label htmlFor={`${k}-${d.date}`}>{l}</label><textarea id={`${k}-${d.date}`} rows={rows} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
                  ))}
                  <div><label htmlFor={`kw-${d.date}`}>Answer (one word)</label><input id={`kw-${d.date}`} className="mono" value={form.keyword ?? ''} onChange={(e) => setForm({ ...form, keyword: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} /></div>
                  <SaveCancel onSave={async () => {
                    for (const f of ['teaser', 'clue', 'hint', 'keyword']) {
                      if ((form[f] ?? '') === (d[f] ?? '')) continue;
                      const r = await run({ kind: 'text', field: f, value: form[f] }, 'Saving…', true);
                      if (!r.ok) return;
                    }
                    setEditing(null);
                  }} />
                </div>
              ) : (
                <>
                  <div className="pz-answer"><span>Answer</span><strong className="mono">{d.keyword}</strong></div>
                  <Clamp className="pz-teaser serif" lines={2}>{d.teaser}</Clamp>
                  <div className="pz-clue"><span className="pz-tag">Riddle</span><Clamp lines={3}>{d.clue}</Clamp></div>
                  <details className="pz-more">
                    <summary>{d.times?.easy ? 'Easy clue' : 'Hint'}{d.cipher ? ' and code' : ''}</summary>
                    <p className="small" style={{ margin: '6px 0 0' }}><strong>{d.times?.easy ? 'Easy clue' : 'Hint'}:</strong> {d.hint}</p>
                    {d.cipher && <p className="small" style={{ margin: '6px 0 0' }}><strong>Code</strong> <span className="muted">(goes out 2 days before)</span>: <span className={d.cipher.text.includes('\n') ? 'cipher-block' : 'mono'}>{d.cipher.text}</span><br /><span className="muted">How it works: {d.cipher.how}</span></p>}
                  </details>
                </>
              )}
            </section>}

            {/* Stops */}
            <section className="psec box stops">
              <div className="psec-head"><h4>Stops</h4></div>
              <ol className="pstops">
                {d.stops.map((s, i) => (
                  <li key={i} className="pstop">
                    <div className="pstop-top">
                      <span className="pstop-time">{t12(s.arrive)}</span>
                      {s.mapsUrl && <a className="pstop-map" href={s.mapsUrl} target="_blank" rel="noreferrer" aria-label={`Map for ${s.name}`}>Map ↗</a>}
                      <strong className="pstop-name">{s.name}</strong>
                    </div>
                    {editing === `note:${i}` ? (
                      <div className="peditor">
                        <textarea rows={3} aria-label={`What to do at ${s.name}`} value={form.value ?? ''} onChange={(e) => setForm({ value: e.target.value })} />
                        <SaveCancel onSave={() => run({ kind: 'text', field: 'whatToDo', stop: i, value: form.value }, 'Saving…')} />
                      </div>
                    ) : <Clamp className="small pstop-note" lines={2}>{s.whatToDo}</Clamp>}
                    {editing === `swap:${i}` && (
                      <div className="peditor">
                        <p className="small muted" style={{ margin: '0 0 8px' }}>{s.alternatives.some((a) => a.fits) ? 'These fit: open then, well reviewed, and close to your other stops.' : `None of the other options fit this plan. Try changing the time, or re-plan the ${n.one}.`}</p>
                        <div className="alts" role="radiogroup" aria-label={`Instead of ${s.name}`}>
                          {s.alternatives.map((a) => (
                            <button key={a.key} type="button" role="radio" aria-checked={form.venueId === a.key} className="alt" disabled={!a.fits} onClick={() => setForm({ venueId: a.key })}>
                              <strong>{a.name}</strong>
                              <span className="small muted">{[a.category, a.rating && `${a.rating}★`, a.minutes != null && `${a.minutes} min from home`].filter(Boolean).join(' · ')}</span>
                              {!a.fits && <span className="small">Won't fit: {a.why}</span>}
                            </button>
                          ))}
                        </div>
                        <SaveCancel label="Swap" onSave={() => run({ kind: 'swap', stop: i, venueId: form.venueId }, 'Checking…')} disabled={!form.venueId} />
                      </div>
                    )}
                    {!locked && !editing?.endsWith(`:${i}`) && (
                      <div className="pstop-acts">
                        {s.alternatives.some((a) => a.fits) && <button type="button" className="mini" onClick={() => start(`swap:${i}`)}>⇄ Swap <span className="muted">{s.alternatives.filter((a) => a.fits).length}</span></button>}
                        <button type="button" className="mini" onClick={() => start(`note:${i}`, { value: s.whatToDo })}>✎ Edit</button>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </section>

            {d.bonus?.length > 0 && (
              <section className="psec box bonus">
                <div className="psec-head"><h4>Bonus photo spots</h4></div>
                <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                  {d.bonus.map((b, i) => <li key={i}><strong>{b.name}</strong>{b.fromYou ? ' (your pick)' : ''}: {b.text}{!kept && <span className="muted"> +{b.points} pts</span>}</li>)}
                </ul>
              </section>
            )}
            {/* Booking */}
            {(tasks > 0 || editing === 'book') && (
              <section className="psec box todo">
                <div className="psec-head"><h4>Before the {n.one}</h4><Edit k="book" init={{ value: (d.bookingTasks ?? []).join('\n'), prep: (d.prepTasks ?? []).join('\n') }} /></div>
                {editing === 'book' ? (
                  <div className="peditor">
                    <label htmlFor={`rv-${d.date}`}>Reserve or buy ahead (one per line)</label>
                    <textarea id={`rv-${d.date}`} rows={3} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
                    <label htmlFor={`pp-${d.date}`}>Prep at home (one per line)</label>
                    <textarea id={`pp-${d.date}`} rows={2} value={form.prep ?? ''} onChange={(e) => setForm({ ...form, prep: e.target.value })} />
                    <SaveCancel onSave={async () => { const r = await run({ kind: 'text', field: 'bookingTasks', value: form.value.split('\n') }, 'Saving…', true); if (r.ok) await run({ kind: 'text', field: 'prepTasks', value: (form.prep ?? '').split('\n') }, 'Saving…'); }} />
                  </div>
                ) : <>
                  {todo.reserve.length > 0 && <ul className="todo">{todo.reserve.map((b) => (
                    <li key={b.text}><span className="todo-tag">{b.label}</span><span>{linkify(b.text)}{b.when && <span className={`todo-when ${b.when.kind}`}>{b.when.text}</span>}</span></li>))}</ul>}
                  {todo.prep.length > 0 && <><p className="eyebrow" style={{ margin: '10px 0 4px' }}>Prep at home</p>
                    <ul className="todo">{todo.prep.map((b) => <li key={b}><span className="todo-tag prep">Bring</span><span>{linkify(b)}</span></li>)}</ul></>}
                </>}
              </section>
            )}
          </>}

          {d.warnings.length > 0 && <p className="note"><strong>Worth knowing: </strong>{d.warnings.join(' · ')}</p>}

          {!locked && (
            <div className="row pfoot">
              <button type="button" className="btn ghost small" disabled={!!busy} onClick={() => setReplan(true)}>
                {busy.startsWith('Re-planning') ? busy : `Re-plan this ${n.one}`}
              </button>
              <button type="button" className="btn ghost small danger" disabled={!!busy} onClick={() => run({ kind: 'remove' }, 'Removing…')}>Remove {n.one}</button>
              <ConfirmDialog open={replan} title={`Re-plan ${fmtLong(d.date)}?`} action={`Re-plan this ${n.one}`} onClose={() => setReplan(false)} onConfirm={() => { setReplan(false); run({ kind: 'move', newDate: d.date }, 'Re-planning… about a minute'); }}>
                Its places{surprised ? '' : kept ? ' and your edits' : ', clue and your edits'} are replaced with new ones. It takes about a minute, and your other {n.many} stay as they are.
              </ConfirmDialog>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
