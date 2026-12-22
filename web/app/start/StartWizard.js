'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Mascot from '../../components/Mascot';
import ThemeVars from '../../components/ThemeVars';
import DatesStep, { nextWeekdays, localIso } from './DatesStep';
import SpeakAbout from './SpeakAbout';

const INTERESTS = ['food', 'outdoors', 'walking', 'live music', 'arts', 'theater', 'comedy', 'movies', 'games', 'active', 'puzzles', 'learning', 'shopping', 'romance'];
// [id, label, examples]. Examples answer "where would Topgolf go?" without a separate help page.
const SPEND = [
  ['restaurants', 'Restaurants', 'dinner, lunch'],
  ['coffee-dessert', 'Coffee & dessert', 'cafés, bakeries'],
  ['drinks', 'Drinks out', 'cocktail bars, wineries, breweries'],
  ['activities', 'Games & competition', 'Topgolf, bowling, axe throwing, escape rooms'],
  ['active', 'Get moving', 'climbing, go-karts, kayaks, skating'],
  ['classes', 'Classes', 'pottery, cooking, dance'],
  ['shows', 'Shows & concerts', 'theater, comedy, live music'],
  ['movies', 'Movies', 'cinema'],
  ['museums', 'Museums', 'museums, galleries'],
  ['attractions', 'Big days out', 'zoo, aquarium, boat tours'],
  ['wellness', 'Spa & unwind', 'day spa, sauna'],
  ['shopping', 'Shopping', 'markets, vintage'],
];
const STEPS = ['Who', 'Where', 'When', 'Spending', 'You two', 'Theme', 'Review'];


// Pilot research: is the buyer one person planning for a partner, or a couple deciding together?
const BUYERS = [['me-for-partner', 'Mine, for my partner'], ['together', 'We decided together'], ['friends', 'For friends'], ['gift', 'It’s a gift for someone']];

function Choice({ on, onClick, title, children }) {
  return <button type="button" className="choice" aria-pressed={on} onClick={onClick}><strong>{title}</strong><span className="muted small">{children}</span></button>;
}
function Chips({ options, value, onChange }) {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return <div className="chips">{options.map(([v, l, hint]) => (
    <button type="button" key={v} className={`chip${hint ? ' hinted' : ''}`} aria-pressed={value.includes(v)} onClick={() => toggle(v)}>
      {l}{hint && <span className="chip-hint">{hint}</span>}
    </button>
  ))}</div>;
}
function TagInput({ value, onChange, placeholder, max = 8, maxLen = 30 }) {
  const [draft, setDraft] = useState('');
  const add = () => { const t = draft.trim(); if (t && !value.includes(t) && value.length < max) onChange([...value, t]); setDraft(''); };
  return (
    <div>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input value={draft} maxLength={maxLen} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className="btn ghost small" onClick={add} disabled={!draft.trim() || value.length >= max}>Add</button>
      </div>
      {value.length > 0 && <div className="chips" style={{ marginTop: 10 }}>{value.map((k) => (
        <button type="button" key={k} className="chip" aria-pressed="true" onClick={() => onChange(value.filter((x) => x !== k))} aria-label={`Remove ${k}`}>{k} ✕</button>
      ))}</div>}
    </div>
  );
}

export default function StartWizard({ themes }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState([]);
  const [tried, setTried] = useState(false); // show what's missing only after they press Next
  const [place, setPlace] = useState(null);
  const [placeState, setPlaceState] = useState('idle');
  const [f, setF] = useState(() => ({
    mode: 'A', plannerName: '', partnerName: '', buyer: '',
    area: '', travelMinutes: 25, travelMode: 'car', dayTrip: true, farMinutes: 75, farTripsPerMonth: 1,
    dates: nextWeekdays(5, 3).map((date) => ({ date, start: '18:00', end: '22:00', farOk: false })),
    budget: 'mid', spendOn: ['restaurants', 'coffee-dessert', 'activities', 'movies', 'museums', 'shows'],
    interests: ['food', 'outdoors', 'romance'], limits: [], keywords: [], bonusSpots: [], difficulty: 'cryptic', clueStyle: 'sequence', vibe: 'romantic', spice: 'flirty',
    theme: themes[0].id,
  }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  // Answers are saved on this phone as they go, so leaving halfway isn't starting over.
  const [resumed, setResumed] = useState(false);
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('mallow:signup') || 'null');
      if (saved?.f && Date.now() - (saved.at ?? 0) < 30 * 864e5) {
        const today = localIso(new Date());
        const dates = (saved.f.dates ?? []).filter((d) => d.date >= today);
        setF((x) => ({ ...x, ...saved.f, theme: themes.some((t) => t.id === saved.f.theme) ? saved.f.theme : x.theme, dates: dates.length ? dates : x.dates }));
        setStep(Math.min(Number(saved.step) || 0, 3));
        setResumed(true);
      }
    } catch { /* nothing saved */ }
    loaded.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!loaded.current) return;
    try { localStorage.setItem('mallow:signup', JSON.stringify({ f, step, at: Date.now() })); } catch { /* private mode */ }
  }, [f, step]);
  const startFresh = () => { try { localStorage.removeItem('mallow:signup'); } catch { /* ignore */ } window.location.reload(); };
  const theme = useMemo(() => themes.find((t) => t.id === f.theme), [themes, f.theme]);

  // Look the town up as they type (debounced), so they see which one we found.
  useEffect(() => {
    if (f.area.trim().length < 3) { setPlace(null); setPlaceState('idle'); return; }
    setPlaceState('looking');
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/geocode?q=${encodeURIComponent(f.area)}`).then((x) => x.json());
        setPlace(r.place); setPlaceState(r.place ? 'found' : 'missing');
      } catch { setPlaceState('missing'); }
    }, 600);
    return () => clearTimeout(t);
  }, [f.area]);

  const farDates = f.dates.filter((d) => d.farOk).length;
  const blockers = [
    !f.mode && 'Pick who plans.',
    step >= 1 && placeState !== 'found' && 'Find your town first.',
    step >= 2 && f.dates.length === 0 && 'Add at least one date.',
    step >= 2 && f.dates.some((d) => !d.date || d.end <= d.start) && 'Each date needs an end time after its start.',
    step >= 2 && f.dayTrip && farDates > f.farTripsPerMonth && `You marked ${farDates} day trips but allowed ${f.farTripsPerMonth}.`,
  ].filter(Boolean);
  const canNext = blockers.length === 0;

  async function submit() {
    setBusy(true); setErrors([]);
    const payload = {
      ...f,
      farMinutes: f.dayTrip ? f.farMinutes : f.travelMinutes,
      farTripsPerMonth: f.dayTrip ? f.farTripsPerMonth : 0,
      dates: f.dates.map((d) => ({ ...d, farOk: f.dayTrip && d.farOk })),
      spendOn: f.budget === 'free' ? [] : f.spendOn,
    };
    try {
      const res = await fetch('/api/seasons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const j = await res.json();
      if (!res.ok) { setErrors(j.error ?? ['Something went wrong.']); setBusy(false); return; }
      await fetch(`/api/p/${j.plannerToken}/generate`, { method: 'POST' });
      try { localStorage.removeItem('mallow:signup'); } catch { /* ignore */ }
      router.push(`/p/${j.plannerToken}`);
    } catch (e) { setErrors([e.message]); setBusy(false); }
  }

  const lines = [
    f.mode === 'A' ? `Hi${f.plannerName ? ` ${f.plannerName}` : ''}! Let's surprise someone.` : 'Ooh, a surprise for both of you. My favourite kind.',
    placeState === 'found' ? `${place.label}. I know it well. Well, I will.` : placeState === 'looking' ? 'Hmm, let me look...' : placeState === 'missing' ? "I can't find that one. Try 'Town, ST'." : 'Where do you two live?',
    'Pick days or nights you are both free. I do the rest.',
    f.budget === 'free' ? 'Free dates are my speciality.' : 'Only things you said yes to. Promise.',
    f.keywords.length ? `"${f.keywords[0]}"... I'm hiding that somewhere.` : 'Inside jokes make the best clues.',
    `${theme.name}? I'll need my ${theme.costume.split(' and ')[0].replace(/^an? /, '')}.`,
    'Ready when you are.',
  ];

  return (
    <main className="wrap">
      <ThemeVars palette={step >= 5 ? theme.palette : null} />
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 18 }}>
        <a href="/" className="brand"><span className="brand-dot" aria-hidden="true" />Mallow</a>
        <span className="muted small">Step {step + 1} of {STEPS.length}: {STEPS[step]}</span>
      </div>
      <div className="progress" style={{ marginBottom: 24 }}><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
      {resumed && <p className="note small" role="status" style={{ marginTop: -12, marginBottom: 20 }}>Picked up where you left off. <button type="button" className="linkish" onClick={startFresh}>Start fresh</button></p>}
      <div className="row" style={{ alignItems: 'flex-end', marginBottom: 24, flexWrap: 'nowrap' }}>
        <Mascot theme={f.theme} palette={theme.palette} interactive
          mood={busy ? 'cheer' : tried && !canNext ? 'oops' : step === 1 && placeState === 'looking' ? 'think' : step === 1 && placeState === 'found' ? 'wow' : step === 1 && placeState === 'missing' ? 'oops' : 'idle'} />
        <div className="speech" key={`${step}-${placeState}`}>{lines[step]}</div>
      </div>

      <div className="card stack">
        {step === 0 && <>
          <h2>Who is this for?</h2>
          <div className="grid2">
            <Choice on={f.mode === 'A'} onClick={() => set('mode', 'A')} title="I'm planning for us">You see the plan and book anything needed. The other person gets only the clues.</Choice>
            <Choice on={f.mode === 'B'} onClick={() => set('mode', 'B')} title="Surprise us both">Neither of you sees the plan. Free dates, no bookings; spend only if you want to.</Choice>
          </div>
          <div className="grid2">
            <div><label htmlFor="pn">Your first name <span className="muted">(optional)</span></label><input id="pn" value={f.plannerName} maxLength={40} onChange={(e) => set('plannerName', e.target.value)} /></div>
            <div><label htmlFor="qn">Their first name: your partner, or the friend you're going with <span className="muted">(optional)</span></label><input id="qn" value={f.partnerName} maxLength={40} onChange={(e) => set('partnerName', e.target.value)} /></div>
          </div>
          <div className="field"><label id="who-l">Whose idea was this? <span className="muted">(optional, it helps us build Mallow)</span></label>
            <div className="chips" role="radiogroup" aria-labelledby="who-l">
              {BUYERS.map(([k, l]) => <button key={k} type="button" role="radio" className="chip" aria-checked={f.buyer === k} aria-pressed={f.buyer === k} onClick={() => set('buyer', f.buyer === k ? '' : k)}>{l}</button>)}
            </div></div>
          <p className="muted small" style={{ margin: 0 }}>Names only appear in the app. They are never sent to the AI that writes the clues.</p>
        </>}

        {step === 1 && <>
          <h2>Where, and how far?</h2>
          <div className="field">
            <label htmlFor="area">Your town or city</label>
            <input id="area" value={f.area} placeholder="e.g. The Woodlands, TX" onChange={(e) => set('area', e.target.value)} autoComplete="address-level2" />
            <p className="small" style={{ margin: '6px 0 0' }} aria-live="polite">
              {placeState === 'looking' && <span className="muted">Looking…</span>}
              {placeState === 'found' && <span className="pill ok">Found {place.label}</span>}
              {placeState === 'missing' && <span className="pill bad">Not found. Try "Town, ST".</span>}
            </p>
          </div>
          <div className="field">
            <label htmlFor="tm">Everyday travel: up to {f.travelMinutes} minutes each way</label>
            <input id="tm" type="range" min="10" max="45" step="5" value={f.travelMinutes} onChange={(e) => set('travelMinutes', Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Getting around</label>
            <div className="chips">{[['car', 'Car'], ['transit', 'Public transport']].map(([v, l]) => <button type="button" key={v} className="chip" aria-pressed={f.travelMode === v} onClick={() => set('travelMode', v)}>{l}</button>)}</div>
          </div>
          <div className="field">
            <label className="check"><input type="checkbox" checked={f.dayTrip} onChange={(e) => set('dayTrip', e.target.checked)} /><span>Allow a longer day trip<br /><span className="muted small">We keep dates close. A day trip goes further, and only on a date you choose.</span></span></label>
            {f.dayTrip && <div className="grid2" style={{ marginTop: 12 }}>
              <div><label htmlFor="fm">Day trip: up to {f.farMinutes} min</label><input id="fm" type="range" min={f.travelMinutes + 15} max="150" step="5" value={Math.max(f.farMinutes, f.travelMinutes + 15)} onChange={(e) => set('farMinutes', Number(e.target.value))} /></div>
              <div><label htmlFor="ft">Day trips this month</label><select id="ft" value={f.farTripsPerMonth} onChange={(e) => set('farTripsPerMonth', Number(e.target.value))}><option value={1}>At most 1</option><option value={2}>Up to 2</option></select></div>
            </div>}
          </div>
        </>}

        {step === 2 && <>
          <h2>When are you both free?</h2>
          <p className="muted small" style={{ margin: 0 }}>Each clue opens at 7am on its day. Every date goes on both your calendars.</p>
          <DatesStep dates={f.dates} onChange={(v) => set('dates', v)} dayTrip={f.dayTrip} />
        </>}

        {step === 3 && <>
          <h2>What will you spend on?</h2>
          <div className="grid2">
            {[['free', 'Free only', 'Parks, walks, views, free events.'], ['low', 'A little', 'Coffee, dessert, cheap eats.'], ['mid', 'Some', 'Dinner, a movie, a museum.'], ['high', 'Treat us', 'Nice dinners, shows, tickets.']].map(([v, t, d]) => (
              <Choice key={v} on={f.budget === v} onClick={() => set('budget', v)} title={t}>{d}</Choice>
            ))}
          </div>
          {f.budget !== 'free' && <div className="field"><label>We're happy to pay for</label><Chips options={SPEND} value={f.spendOn} onChange={(v) => set('spendOn', v)} /></div>}
        </>}

        {step === 4 && <>
          <h2>Tell us about you two</h2>
          <SpeakAbout onAdd={(x) => setF((o) => ({ ...o, interests: [...new Set([...o.interests, ...x.interests])], keywords: [...new Set([...o.keywords, ...x.keywords])].slice(0, 8), limits: [...new Set([...o.limits, ...x.limits])].slice(0, 8), about: [o.about, x.about].filter(Boolean).join(' ').slice(0, 600) }))} />
          {f.about && <p className="note small" style={{ margin: 0 }}>Note for the planner: {f.about} <button type="button" className="linkish" onClick={() => set('about', '')}>Remove</button></p>}
          <div className="field"><label>You both enjoy</label><Chips options={INTERESTS.map((i) => [i, i[0].toUpperCase() + i.slice(1)])} value={f.interests} onChange={(v) => set('interests', v)} /></div>
          <div className="field"><label>Words or phrases that mean something to you</label><p className="muted small">Inside jokes, a pet's name, where you met. We hide them in the puzzles. We never explain them.</p><TagInput value={f.keywords} onChange={(v) => set('keywords', v)} placeholder="e.g. pancakes" /></div>
          <div className="field"><label>Spots you’d love to sneak in <span className="muted small">(optional)</span></label><p className="muted small">A mural, a famous bench, a view, the place you first kissed. Mallow adds them as bonus photo stops for extra points, and finds more like them near each date.</p><TagInput value={f.bonusSpots ?? []} onChange={(v) => set('bonusSpots', v)} max={6} maxLen={80} placeholder="e.g. You Are Loved bench, Northshore Park" /></div>
          <div className="field"><label>Anything to avoid?</label><TagInput value={f.limits} onChange={(v) => set('limits', v)} placeholder="e.g. no spicy food, no heights" /></div>
          <div className="field"><label>Puzzle difficulty</label><div className="grid2">
            {[['easy', 'Easy', 'A friendly hint. Under a minute.'], ['cryptic', 'Cryptic', 'A riddle with a twist.'], ['hard', 'Hard', 'Anagrams, ciphers, hidden words.']].map(([v, t, d]) => <Choice key={v} on={f.difficulty === v} onClick={() => set('difficulty', v)} title={t}>{d}</Choice>)}
          </div><p className="muted small" style={{ marginTop: 8 }}>Stuck on the day? Every clue has an easier hint, for a small points penalty.</p></div>
          <div className="field"><label>How clues arrive</label><div className="grid2">
            {[['sequence', 'A sequence (recommended)', 'Two days before: a coded message (20 pts). 7am on the day: a cryptic clue (10). A few hours before: an easy one (5).'], ['single', 'One clue', 'A single clue at 7am on the day (10 pts).']].map(([v, t, d]) => <Choice key={v} on={f.clueStyle === v} onClick={() => set('clueStyle', v)} title={t}>{d}</Choice>)}
          </div></div>
          <div className="field"><label>What kind of dates?</label><div className="grid2">
            {[['romantic', 'Romantic', 'Closeness first. Cosy spots, sweet moments.'], ['playful', 'Fun and playful', 'Games, competition and laughs, a little romance.'], ['friends', 'Just friends', 'Platonic adventures. No romance at all.']].map(([v, t, d]) => <Choice key={v} on={f.vibe === v} onClick={() => set('vibe', v)} title={t}>{d}</Choice>)}
          </div></div>
          {f.vibe !== 'friends' && <div className="field"><label>Tone</label><div className="chips">{[['sweet', 'Sweet (PG)'], ['flirty', 'Flirty (PG-13)']].map(([v, l]) => <button type="button" key={v} className="chip" aria-pressed={f.spice === v} onClick={() => set('spice', v)}>{l}</button>)}</div></div>}
        </>}

        {step === 5 && <>
          <h2>Pick a theme</h2>
          <p className="muted small" style={{ margin: 0 }}>The theme changes the whole month: colours, the clue writer's voice, and what Mallow wears.</p>
          <div className="grid2">{themes.map((t) => (
            <button type="button" key={t.id} className="choice" aria-pressed={f.theme === t.id} onClick={() => set('theme', t.id)} style={{ background: t.palette.bg }}>
              <div className="row" style={{ flexWrap: 'nowrap' }}><Mascot theme={t.id} palette={t.palette} label={`Mallow in ${t.name} costume`} />
                <div><strong style={{ color: t.palette.ink }}>{t.name}</strong><span className="small" style={{ color: t.palette.ink, opacity: .75 }}>{t.voice}</span></div></div>
            </button>
          ))}</div>
        </>}

        {step === 6 && <>
          <h2>Ready?</h2>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            <li>{f.mode === 'A' ? 'You plan; your partner is surprised.' : 'Both of you are surprised. Free, no bookings.'}</li>
            <li>{place?.label}, up to {f.travelMinutes} min by {f.travelMode === 'car' ? 'car' : 'public transport'}{f.dayTrip ? `; ${f.farTripsPerMonth} day trip up to ${f.farMinutes} min` : ''}.</li>
            <li>{f.dates.length} date{f.dates.length === 1 ? '' : 's'}: {f.dates.map((d) => new Date(`${d.date}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })).join(', ')}.</li>
            <li>Budget: {f.budget}{f.budget !== 'free' ? ` (${f.spendOn.length} kinds of spending)` : ''}. Puzzles: {f.difficulty}, {f.clueStyle === 'sequence' ? 'in a sequence' : 'one clue each'}. Theme: {theme.name}.</li>
          </ul>
          <p className="muted small">We will find open, well-rated places and real events for each date, write the clues, and check every stop before you see it. This takes a minute or two.</p>
          {errors.length > 0 && <div className="error" role="alert">{errors.map((e) => <div key={e}>{e}</div>)}</div>}
        </>}
      </div>

      <p className="small" style={{ color: '#A3221A', marginTop: 12, minHeight: '1.5em' }} role="status">{tried && step > 0 && step < 6 && !canNext ? blockers[0] : ''}</p>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
        <button type="button" className="btn ghost" onClick={() => setStep(step - 1)} disabled={step === 0 || busy}>Back</button>
        {step < 6
          ? <button type="button" className="btn" onClick={() => { if (!canNext) { setTried(true); return; } setTried(false); setStep(step + 1); }} aria-disabled={!canNext}>Next</button>
          : <button type="button" className="btn" onClick={submit} disabled={busy || !canNext}>{busy ? 'Planning…' : 'Plan our dates'}</button>}
      </div>
    </main>
  );
}
