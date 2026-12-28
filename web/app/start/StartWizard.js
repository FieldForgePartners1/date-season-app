'use client';
const AGE_RANGES = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Brand from '../../components/Brand';
import Mascot from '../../components/Mascot';
import ThemeVars from '../../components/ThemeVars';
import DatesStep, { localIso, PLAN_DATES, MAX_DAYS } from './DatesStep';
import { BUDGETS, BUDGET_NOTE, FAMILY_BUDGET_NOTE, words, budgetLabel, DIFFICULTY, CLUE_STYLE, VIBE, TONE, PUZZLE } from '../../lib/labels';
import { count } from '../../components/Visit';
import SpeakAbout from './SpeakAbout';
import { YOUNGEST, NO_SPEND, onePhone, endsTooLate, latestEnd } from '../../../engine/src/family.js';
import { FAMILY_OPEN, withoutFamily } from '../../lib/family-open';
import { DRAFT, ANSWERS, readDraft, readAnswers, worthKeeping } from '../../lib/draft';
import { forget, places } from '../../components/Remember';
import { circleOf, samePeople, readAgain } from '../../lib/again';

const INTERESTS = ['food', 'outdoors', 'walking', 'live music', 'arts', 'theater', 'comedy', 'movies', 'games', 'active', 'puzzles', 'learning', 'shopping', 'romance'];
// [id, label, examples]. Examples answer "where would Topgolf go?" without a separate help page.
const SPEND = [
  ['restaurants', 'Restaurants'],
  ['coffee-dessert', 'Coffee & dessert'],
  ['drinks', 'Drinks out', '21+'],
  ['activities', 'Games', 'Topgolf, axe throwing'],
  ['active', 'Get moving', 'go-karts, climbing'],
  ['classes', 'Classes', 'pottery, cooking'],
  ['shows', 'Shows & concerts'],
  ['movies', 'Movies'],
  ['museums', 'Museums'],
  ['attractions', 'Big days out', 'zoo, aquarium'],
  ['wellness', 'Spa'],
  ['shopping', 'Shopping'],
];
// Four steps to a first plan. Everything else has a sensible default and lives under Fine-tune on Review.
const STEPS = ['Where', 'When', 'Budget', 'Review'];


// Pilot research: is the buyer one person planning for a partner, or a couple deciding together?
const BUYERS = [['me-for-partner', 'Mine, for my partner'], ['together', 'We decided together'], ['friends', 'For friends'], ...(FAMILY_OPEN ? [['family', 'For family']] : []), ['gift', 'It’s a gift for someone']];

// Homepage cards: /start?for=... fills in what the card already told us. Anything here can still be changed.
const FOR = {
  surprise: { mode: 'A', keep: false, buyer: 'me-for-partner', planCount: 1, group: false, family: false },
  night: { mode: 'A', keep: false, buyer: '', planCount: PLAN_DATES, group: false, family: false },
  friends: { mode: 'A', keep: false, buyer: 'friends', planCount: 1, group: true, family: false, vibe: 'friends' },
  family: { mode: 'A', keep: false, buyer: 'family', planCount: 1, group: false, family: true, vibe: 'friends' },
};
// What picking (or leaving) Family changes. Romance goes, big days out come in, and the group flag is worked out from the names.
const toFamily = (x) => ({ ...x, family: true, group: false, vibe: 'friends', interests: x.interests.filter((i) => i !== 'romance'),
  spendOn: x.family || x.spendOn.includes('attractions') ? x.spendOn : [...x.spendOn, 'attractions'] });
// Same people as an earlier plan: bring back who they are, and nothing else they might want to change.
const withPeople = (x, p) => {
  if (p.circle === 'family') return { ...toFamily(x), again: p.token, youngest: p.youngest ?? '', familySize: p.familySize ?? '', guests: p.guests ?? [] };
  const y = { ...x, again: p.token, family: false, group: p.circle === 'group', vibe: p.vibe, interests: x.family ? [...new Set([...x.interests, 'romance'])] : x.interests };
  return p.circle === 'group' ? { ...y, guests: p.guests ?? [] } : y;
};

const t12 = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };
const shortDay = (s) => new Date(`${s}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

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
  const S = STEPS[step];
  const [tune, setTune] = useState(false);
  // After Next/Back: show the new step from the top and put keyboard focus on its heading.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    // Past step one, a refresh must not refill what they've since changed.
    if (step > 0 && window.location.search) window.history.replaceState(null, '', window.location.pathname);
    window.scrollTo({ top: 0, behavior: 'auto' });
    const h = document.querySelector('.wizard-card h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }, [step]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState([]);
  const [tried, setTried] = useState(false); // show what's missing only after they press Next
  const [place, setPlace] = useState(null);
  const [placeState, setPlaceState] = useState('idle');
  const [f, setF] = useState(() => ({
    mode: 'A', keep: false, plannerName: '', partnerName: '', buyer: '', group: false, family: false, youngest: '', familySize: '', guests: [],
    area: '', travelMinutes: 25, travelMode: 'car', dayTrip: false, farMinutes: 75, farTripsPerMonth: 1,
    dates: [], planCount: PLAN_DATES, // no assumed dates: they pick, or use a shortcut
    budget: 'mid', spendOn: ['restaurants', 'coffee-dessert', 'activities', 'movies', 'museums', 'shows'],
    interests: ['food', 'outdoors', 'romance'], limits: [], keywords: [], bonusSpots: [], difficulty: 'cryptic', clueStyle: 'sequence', puzzleStyle: 'riddle', vibe: 'romantic', spice: 'flirty', again: '',
    theme: '', // theirs to pick, on Review
  }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  // Answers are saved on this phone as they go, so leaving halfway isn't starting over.
  // Version 3 is when people began picking the theme themselves. Before that a draft held one nobody chose.
  const [resumed, setResumed] = useState(''); // '', 'draft' or 'again'
  const [loaded, setLoaded] = useState(false);
  const [past, setPast] = useState([]); // earlier plans to learn from
  const replaces = useRef(null); // the failed plan these answers came from
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      // /start?again=1 comes from a plan that failed: same answers, ready to change.
      const again = params.get('again') === '1' ? readAnswers(localStorage.getItem(ANSWERS)) : null;
      if (again) replaces.current = again.token;
      const saved = again ? { f: again.f, step: 0, v: 3 } : readDraft(localStorage.getItem(DRAFT));
      if (saved) {
        const today = localIso(new Date());
        const dates = (saved.f.dates ?? []).filter((d) => d.date >= today);
        setF((x) => ({ ...x, ...(FAMILY_OPEN ? saved.f : withoutFamily(saved.f)), theme: saved.v >= 3 && themes.some((t) => t.id === saved.f.theme) ? saved.f.theme : '', dates: dates.slice(0, MAX_DAYS) }));
        setStep(saved.v >= 2 ? Math.min(Number(saved.step) || 0, 2) : 0);
        setResumed(again ? 'again' : 'draft');
      }
      // /start?dates=1 comes from "Plan one date"; /start?dates=month from "Plan a month".
      const want = params.get('dates');
      if (want === '1' || want === '4' || want === 'month') setF((x) => ({ ...x, planCount: want === 'month' ? PLAN_DATES : Number(want) }));
      // /start?gift=1: a present. The planner page opens the gift card (note, opening day, printable card).
      if (params.get('gift') === '1') setF((x) => ({ ...x, mode: 'A', keep: false, buyer: 'gift' }));
      // /start?area=... comes from "Plan our next date": the town they already gave.
      const town = params.get('area')?.trim().slice(0, 80);
      if (town) { setF((x) => ({ ...x, area: town })); setStep(0); }
      // /start?theme=... comes from the home page cards and "Try a different theme". Still theirs to change.
      const wear = themes.find((t) => t.id === params.get('theme'));
      if (wear) setF((x) => ({ ...x, theme: wear.id }));
      const why = FOR[params.get('for')];
      if (why) {
        // A saved draft from a friends plan shouldn't make a couple's date platonic.
        setF((x) => { const y = { ...x, again: '', vibe: x.vibe === 'friends' ? 'romantic' : x.vibe, ...why }; return !why.family ? y : FAMILY_OPEN ? toFamily({ ...y, family: x.family }) : withoutFamily(y); });
        setStep(0);
      }
    } catch { /* nothing saved */ }
    setLoaded(true);
    // Plans this phone (or account) knows, to offer "same people as last time". A plan's own "Plan our next
    // date" button names itself after the #, and is picked for them. It can be changed like any answer.
    const from = readAgain(window.location.hash);
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const items = [...(from ? [from] : []), ...places()].map(({ kind, token }) => ({ kind, token }));
    fetch('/api/again', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) })
      .then((r) => (r.ok ? r.json() : null)).then((j) => {
        const plans = (j?.plans ?? []).filter((p) => FAMILY_OPEN || p.circle !== 'family');
        setPast(plans);
        const mine = from && plans.find((p) => p.tokens.includes(from.token));
        if (mine) setF((x) => withPeople(x, mine));
      }).catch(() => { /* no offer, nothing lost */ });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!loaded) return;
    try {
      if (worthKeeping({ f, step })) localStorage.setItem(DRAFT, JSON.stringify({ f, step, v: 3, at: Date.now() }));
      else localStorage.removeItem(DRAFT);
    } catch { /* private mode */ }
  }, [loaded, f, step]);
  const startFresh = () => { try { localStorage.removeItem(DRAFT); } catch { /* ignore */ } window.location.reload(); };
  const theme = useMemo(() => themes.find((t) => t.id === f.theme) ?? null, [themes, f.theme]);
  const themesRef = useRef(null);

  // Look the town up as they type (debounced), so they see which one we found.
  useEffect(() => {
    if (f.area.trim().length < 3) { setPlace(null); setPlaceState('idle'); return; }
    setPlaceState('looking');
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/geocode?q=${encodeURIComponent(f.area)}`).then((x) => x.json());
        setPlace(r.place); setPlaceState(r.place ? 'found' : r.needsState ? 'state' : 'missing');
      } catch { setPlaceState('missing'); }
    }, 600);
    return () => clearTimeout(t);
  }, [f.area]);

  const minors = !!f.family && !!f.youngest && f.youngest !== 'adults';
  const young = !!f.family && onePhone({ family: f }); // under 13s: a head count, no names, one link
  const coming = young ? Number(f.familySize) : f.guests.length + 1;
  const noSpend = (f.family && NO_SPEND[f.youngest]) || [];
  const group = f.family ? coming > 2 : f.group;
  const W = words({ vibe: f.vibe });
  const late = minors ? f.dates.filter((d) => endsTooLate({ family: f }, d.end)) : [];
  const farDates = f.dates.filter((d) => d.farOk).length;
  const blockers = [
    !f.mode && 'Pick who plans.',
    f.family && !f.youngest && 'How old is the youngest person coming?',
    young && !f.familySize && 'How many of you are coming?',
    f.family && !young && !f.guests.length && 'Add the name of at least one person coming with you.',
    !f.family && f.group && f.guests.length < 3 && 'Add at least 3 names: a group is 4 to 6 people, you included.',
    placeState !== 'found' && (placeState === 'state' ? 'Add your state, or use a ZIP code.' : 'Tell us where you are: a city and state, or a ZIP code.'),
    step >= 1 && f.dates.length < f.planCount && (f.planCount === 1 ? 'Pick a day.' : `Pick at least ${f.planCount} days: your plan has ${f.planCount} dates.`),
    step >= 1 && f.dates.some((d) => !d.date || d.end <= d.start) && 'Each date needs an end time after its start.',
    step >= 1 && late.length > 0 && `With the youngest you picked, adventures end by ${t12(latestEnd({ family: f }))}. Change the time on ${late.map((d) => shortDay(d.date)).join(', ')}.`,
    step >= 1 && f.dayTrip && farDates > f.farTripsPerMonth && `You marked ${farDates} day trips but allowed ${f.farTripsPerMonth}.`,
    step === STEPS.length - 1 && !theme && 'Pick a theme.',
  ].filter(Boolean);
  const mode = minors ? 'A' : f.mode; // with kids along, an adult always sees the plan first
  const canNext = blockers.length === 0;
  // The earlier plan this one learns from. Changing who's coming quietly lets go of it, and the screen shows that.
  const again = past.find((p) => p.tokens.includes(f.again) && p.circle === circleOf(f) && samePeople(p.names, young ? [] : f.group || f.family ? f.guests : [f.partnerName])) ?? null;
  const keep = f.keep && mode === 'A' && (!group || young); // a group always gets links

  async function submit() {
    if (!canNext) { setTried(true); if (!theme) themesRef.current?.scrollIntoView({ block: 'center' }); return; }
    setBusy(true); setErrors([]);
    const payload = {
      ...f, keep, mode, group: group && !young, guests: young ? [] : f.guests, partnerName: young ? '' : f.partnerName, familySize: coming, family: f.family ? { youngest: f.youngest } : null,
      farMinutes: f.dayTrip ? f.farMinutes : f.travelMinutes,
      farTripsPerMonth: f.dayTrip ? f.farTripsPerMonth : 0,
      dates: f.dates.map((d) => ({ ...d, farOk: f.dayTrip && d.farOk })),
      spendOn: f.budget === 'free' ? [] : f.spendOn.filter((x) => !noSpend.includes(x)),
      ages: minors ? null : f.ages,
      again: again ? { kind: again.kind, token: again.token } : null,
    };
    try {
      const res = await fetch('/api/seasons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const j = await res.json();
      if (!res.ok) { setErrors(j.error ?? ['Something went wrong.']); setBusy(false); return; }
      await fetch(`/api/p/${j.plannerToken}/generate`, { method: 'POST' });
      count('planned');
      if (replaces.current) forget(replaces.current); // the failed plan these answers replace
      try {
        localStorage.setItem(ANSWERS, JSON.stringify({ token: j.plannerToken, f, at: Date.now() }));
        localStorage.removeItem(DRAFT);
      } catch { /* ignore */ }
      router.push(`/p/${j.plannerToken}`);
    } catch (e) { setErrors([e.message]); setBusy(false); }
  }

  const lines = [
    placeState === 'found' ? `${place.label}. I know it well. Well, I will.` : placeState === 'looking' ? 'Hmm, let me look...' : placeState === 'missing' ? "I can't find that one. Try 'Town, ST'." : group || f.family ? 'Where are you all?' : 'Where do you two live?',
    f.planCount === 1 ? `Pick a day. One ${W.one}, done properly.` : `Pick ${f.planCount} to ${MAX_DAYS} days. I plan the best ${f.planCount}.`,
    f.budget === 'free' ? 'Free days out are my specialty.' : 'Only things you said yes to. Promise.',
    theme ? 'Ready when you are.' : 'What should I wear?',
  ];

  return (
    <main id="main" className="wrap">
      <h1 className="sr-only">Plan your dates</h1>
      <ThemeVars palette={S === 'Review' ? theme?.palette : null} />
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 18 }}>
        <Brand />
        <span className="muted small">{step + 1}/{STEPS.length} · {STEPS[step]}</span>
      </div>
      <div className="progress" style={{ marginBottom: 24 }}><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
      {resumed && <p className="note small" role="status" style={{ marginTop: -12, marginBottom: 20 }}>{resumed === 'again' ? 'Your answers are all here. Change what you need, then plan again.' : <>Picked up where you left off. <button type="button" className="linkish" onClick={startFresh}>Start fresh</button></>}</p>}
      <div className="row" style={{ alignItems: 'flex-end', marginBottom: 24, flexWrap: 'nowrap' }}>
        <Mascot theme={theme?.id} palette={theme?.palette} interactive
          mood={busy ? 'cheer' : tried && !canNext ? 'oops' : step === 0 && placeState === 'looking' ? 'think' : step === 0 && placeState === 'found' ? 'wow' : step === 0 && placeState === 'missing' ? 'oops' : 'idle'} />
        <div className="speech" key={`${step}-${placeState}`}>{lines[step]}</div>
      </div>

      <div className="card stack wizard-card">
        {S === 'Review' && <>
          <h2 id="sees-l">Who sees the plan?</h2>
          <div className="across" role="group" aria-labelledby="sees-l">
            <Choice on={mode === 'A' && !keep} onClick={() => setF((x) => ({ ...x, mode: 'A', keep: false }))} title={young ? 'Solve clues on my phone' : group ? 'Send everyone a link' : 'Send them a link'}>You see the plan. {young ? 'The kids crack the clues on your phone.' : `${group ? 'They each get a link with' : 'They get'} clues to solve.`}</Choice>
            {(!group || young) && <Choice on={keep} onClick={() => setF((x) => ({ ...x, mode: 'A', keep: true }))} title="Keep it to myself">Only you see it. No link, no clues, so you can make it your own idea.</Choice>}
            {!minors && <Choice on={mode === 'B'} onClick={() => setF((x) => ({ ...x, mode: 'B', keep: false }))} title={group ? 'Surprise us all' : 'Surprise us both'}>{group ? 'Nobody' : 'Neither of you'} sees the plan ahead. Free places only, so there’s nothing to book.</Choice>}
          </div>
          <h2 id="theme-l" ref={themesRef}>Pick a theme</h2>
          <p className="small muted" style={{ margin: 0 }}>{keep ? 'It changes how your plan looks and sounds, and nudges where you go.' : 'Each one has its own codes, clues, games and facts, and nudges where you go. Any theme works in any month.'}</p>
          <div className="grid2 theme-grid" role="group" aria-labelledby="theme-l">{themes.map((t) => (
            <button type="button" key={t.id} className="choice" aria-pressed={f.theme === t.id} onClick={() => set('theme', t.id)} style={{ background: t.palette.bg }}>
              <span className="row" style={{ flexWrap: 'nowrap' }}><Mascot theme={t.id} palette={t.palette} label="" />
                <span><strong style={{ color: t.palette.ink }}>{t.name}</strong><span className="small" style={{ color: t.palette.ink }}>{t.pitch}</span>
                  {again?.themes?.includes(t.id) && <span className="small theme-had" style={{ color: t.palette.ink }}>You’ve had this one</span>}</span></span>
            </button>
          ))}</div>
          <h3>Your plan</h3>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            {f.family && <li>A family adventure for {coming}{young ? '' : `: you and ${f.guests.join(', ')}`}. Youngest: {YOUNGEST[f.youngest]?.label.toLowerCase()}.</li>}
            {!f.family && group && <li>A group adventure for {f.guests.length + 1}: you, {f.guests.join(', ')}. Everyone gets their own link.</li>}
            {again && <li>Learning from last time: {again.who}.</li>}
            <li>{place?.label}, up to {f.travelMinutes} min by {f.travelMode === 'car' ? 'car' : 'public transit'}{f.dayTrip ? `; ${f.farTripsPerMonth} day trip up to ${f.farMinutes} min` : ''}.</li>
            <li>{f.dates.length > f.planCount ? `Best ${f.planCount} of ${f.dates.length} days: ` : `${f.dates.length} ${f.dates.length === 1 ? W.one : W.many}: `}{[...f.dates].sort((x, y) => x.date.localeCompare(y.date)).map((d) => new Date(`${d.date}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })).join(' · ')}.</li>
            <li>Budget: {budgetLabel(f.budget)} {f.family ? 'for everyone' : group ? 'per person' : 'for two'}, per {W.one}{f.limits.length ? `. Avoiding: ${f.limits.join(', ')}` : ''}.</li>
            <li>{!keep && <>Puzzles: {DIFFICULTY[f.difficulty]}, {CLUE_STYLE[f.clueStyle]}, {PUZZLE[f.puzzleStyle ?? 'riddle'].toLowerCase()}. </>}{group || f.family ? '' : <>Vibe: {VIBE[f.vibe]}{f.vibe !== 'friends' ? `, ${TONE[f.spice]}` : ''}. </>}</li>
          </ul>
          <p className="muted small">Takes about 2 minutes.</p>
          {errors.length > 0 && <div className="error" role="alert">{errors.map((e) => <div key={e}>{e}</div>)}</div>}
        </>}
        {S === 'Review' && <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} aria-expanded={tune} onClick={() => setTune(!tune)}>{tune ? 'Hide fine-tuning' : `Fine-tune (optional): names, ${keep ? 'interests' : 'puzzles'}`}</button>}
        {S === 'Review' && tune && <>
          <h3>Who is this for?</h3>
          <div className="grid2">
            <div><label htmlFor="pn">Your name <span className="muted">(optional)</span></label><input id="pn" value={f.plannerName} maxLength={40} onChange={(e) => set('plannerName', e.target.value)} /></div>
            {!f.family && <div><label htmlFor="qn">Their name <span className="muted">(optional)</span></label><input id="qn" placeholder="Partner or friend" value={f.partnerName} maxLength={40} onChange={(e) => set('partnerName', e.target.value)} /></div>}
          </div>
          <div className="field"><label id="who-l">Whose idea? <span className="muted">(optional)</span></label>
            <div className="chips" role="radiogroup" aria-labelledby="who-l">
              {BUYERS.map(([k, l]) => <button key={k} type="button" role="radio" className="chip" aria-checked={f.buyer === k} onClick={() => set('buyer', f.buyer === k ? '' : k)}>{l}</button>)}
            </div></div>
          <p className="muted small" style={{ margin: 0 }}>Names never go to the AI.</p>
        </>}

        {S === 'Where' && <>
          <h2>One date or a month?</h2>
          <div className="chips" role="radiogroup" aria-label="How many dates">
            {[[1, 'One date'], [PLAN_DATES, `A month: ${PLAN_DATES} dates`], [4, 'A month: 4 dates']].map(([n, l]) => <button key={n} type="button" role="radio" className="chip" aria-checked={f.planCount === n} onClick={() => set('planCount', n)}>{l}</button>)}
          </div>
          <h2 style={{ marginTop: 8 }}>Who’s coming?</h2>
          {past.length > 0 && <div className="field"><span className="lbl" id="ag-l">Same people as last time?</span>
            <div className="chips" role="radiogroup" aria-labelledby="ag-l">
              {past.map((p) => <button key={p.token} type="button" role="radio" className="chip" aria-checked={again === p} onClick={() => setF((x) => withPeople(x, p))}>{p.who}</button>)}
              <button type="button" role="radio" className="chip" aria-checked={!again} onClick={() => set('again', '')}>Someone else</button>
            </div>
            <p className="small muted" style={{ margin: '8px 0 0' }}>{again ? 'Mallow leans on what you rated, and looks for new places first.' : 'Pick them and Mallow uses what you rated. Otherwise it starts fresh.'}</p>
          </div>}
          <div className="grid2">
            <Choice on={!f.group && !f.family} onClick={() => setF((x) => ({ ...x, group: false, family: false, interests: x.family ? [...new Set([...x.interests, 'romance'])] : x.interests, vibe: x.vibe === 'friends' && (x.group || x.family) && x.buyer !== 'friends' ? 'romantic' : x.vibe }))} title="Just us two">A date for a couple, or two friends</Choice>
            <Choice on={f.group && !f.family} onClick={() => setF((x) => ({ ...x, group: true, family: false, vibe: 'friends' }))} title="A group">An adventure for 4 to 6 friends</Choice>
            {FAMILY_OPEN ? <Choice on={!!f.family} onClick={() => setF(toFamily)} title="Family">An adventure for 2 to 6: siblings, parents, kids</Choice>
              : <div className="choice soon"><strong>Family</strong><span className="muted small">Coming soon</span></div>}
          </div>
          {f.family && <>
            <div className="field"><span className="lbl" id="yng-l">How old is the youngest?</span>
              <div className="chips" role="radiogroup" aria-labelledby="yng-l">
                {Object.entries(YOUNGEST).map(([k, y]) => <button key={k} type="button" role="radio" className="chip" aria-checked={f.youngest === k} onClick={() => setF((x) => ({ ...x, youngest: k, ...(onePhone({ family: { youngest: k } }) ? { familySize: x.familySize || (x.guests.length ? x.guests.length + 1 : ''), guests: [] } : {}), difficulty: k === 'kids' || k === 'little' ? 'easy' : x.difficulty }))}>{y.label}</button>)}
              </div>
              {minors && <p className="small muted" style={{ margin: '8px 0 0' }}>No bars or late nights: done by {t12(latestEnd({ family: f }))}. {young ? 'The kids solve the clues on your phone, so we don’t ask for their names.' : ''}</p>}
            </div>
            {f.youngest && !young && <div className="field">
              <label>Who’s coming with you? <span className="muted">(1 to 5 first names)</span></label>
              <TagInput value={f.guests} onChange={(v) => set('guests', v)} placeholder="Add a name" max={5} maxLen={40} />
            </div>}
            {young && <div className="field"><span className="lbl" id="size-l">How many of you, counting yourself?</span>
              <div className="chips" role="radiogroup" aria-labelledby="size-l">
                {[2, 3, 4, 5, 6].map((n) => <button key={n} type="button" role="radio" className="chip" aria-checked={f.familySize === n} onClick={() => set('familySize', n)}>{n}</button>)}
              </div>
            </div>}
          </>}
          {f.group && !f.family && <div className="field">
            <label>Who else is coming? <span className="muted">(3 to 5 names; each gets their own link)</span></label>
            <TagInput value={f.guests} onChange={(v) => set('guests', v)} placeholder="Add a name" max={5} maxLen={40} />
            <p className="small muted" style={{ margin: '6px 0 0' }}>Bigger groups are coming later.</p>
          </div>}
          {!f.group && !f.family && <div className="field"><span className="lbl" id="vibe-l">What kind of date?</span>
            <div className="chips" role="radiogroup" aria-labelledby="vibe-l">
              {[['romantic', 'Romantic'], ['playful', 'Fun and playful'], ['friends', 'Just friends']].map(([v, l]) => <button key={v} type="button" role="radio" className="chip" aria-checked={f.vibe === v} onClick={() => set('vibe', v)}>{l}</button>)}
            </div></div>}
          <h2 style={{ marginTop: 8 }}>Where are you?</h2>
          <div className="field">
            <label htmlFor="area">City and state, or ZIP code</label>
            <div className="input-check" data-ok={placeState === 'found' ? '' : undefined}>
              <input id="area" value={f.area} placeholder="e.g. The Woodlands, TX" onChange={(e) => set('area', e.target.value)} autoComplete="postal-code" />
              {placeState === 'found' && <span className="tick" aria-hidden="true" title={place.label}>✓</span>}
            </div>
            <p className="small" style={{ margin: '6px 0 0' }} aria-live="polite">
              {placeState === 'looking' && <span className="muted">Looking…</span>}
              {placeState === 'found' && <strong className="muted">{place.label}</strong>}
              {placeState === 'state' && <span className="muted">Add the state, like “Spring, TX”, or use a ZIP.</span>}
              {placeState === 'missing' && <span className="pill bad">Not found. Check the city and state, or use a ZIP.</span>}
            </p>
          </div>
          <div className="field">
            <label htmlFor="tm">Travel up to {f.travelMinutes} min</label>
            <input id="tm" type="range" min="10" max="45" step="5" value={f.travelMinutes} onChange={(e) => set('travelMinutes', Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Getting around</label>
            <div className="chips">{[['car', 'Car'], ['transit', 'Public transit']].map(([v, l]) => <button type="button" key={v} className="chip" aria-pressed={f.travelMode === v} onClick={() => set('travelMode', v)}>{l}</button>)}</div>
          </div>
          <div className="field">
            <label className="check"><input type="checkbox" checked={f.dayTrip} onChange={(e) => set('dayTrip', e.target.checked)} /><span>Allow one longer day trip</span></label>
            {f.dayTrip && <div className="grid2" style={{ marginTop: 12 }}>
              <div><label htmlFor="fm">Day trip: up to {f.farMinutes} min</label><input id="fm" type="range" min={f.travelMinutes + 15} max="150" step="5" value={Math.max(f.farMinutes, f.travelMinutes + 15)} onChange={(e) => set('farMinutes', Number(e.target.value))} /></div>
              <div><label htmlFor="ft">Day trips this month</label><select id="ft" value={f.farTripsPerMonth} onChange={(e) => set('farTripsPerMonth', Number(e.target.value))}><option value={1}>At most 1</option><option value={2}>Up to 2</option></select></div>
            </div>}
          </div>
        </>}

        {S === 'When' && <>
          <h2>When are you {group ? 'all' : 'both'} free?</h2>
          <DatesStep dates={f.dates} onChange={(v) => set('dates', v)} dayTrip={f.dayTrip} plan={f.planCount} max={f.planCount === 4 ? 6 : MAX_DAYS} youngest={f.family ? f.youngest : ''} />
        </>}

        {S === 'Budget' && <>
          <h2>{f.family ? 'Budget for everyone, per adventure' : group ? 'Budget per person, per adventure' : 'Budget for two, per date'}</h2>
          <p className="small muted" style={{ margin: 0 }}>{f.family ? FAMILY_BUDGET_NOTE : BUDGET_NOTE}</p>
          <div className="grid2 tight">
            {BUDGETS.map(([v, t, d]) => (
              <Choice key={v} on={f.budget === v} onClick={() => set('budget', v)} title={t}>{d}</Choice>
            ))}
          </div>
          {f.budget !== 'free' && <div className="field"><label>Happy to pay for</label><Chips options={minors ? SPEND.filter(([k]) => !noSpend.includes(k)).map((o) => (o[0] === 'activities' ? ['activities', 'Games', 'bowling, mini golf'] : o)) : SPEND} value={f.spendOn} onChange={(v) => set('spendOn', v)} /></div>}
          <div className="pair">
          <div className="field"><label>Anything to avoid?</label><TagInput value={f.limits} onChange={(v) => set('limits', v)} placeholder="e.g. heights, seafood, crowds" /></div>
          <div className="field"><label>Inside jokes &amp; special words <span className="muted">(optional, up to 20)</span></label>
            <TagInput value={f.keywords} onChange={(v) => set('keywords', v)} placeholder="e.g. pancakes, “the tent incident”" max={20} />
            <p className="small muted" style={{ margin: '6px 0 0' }}>Press Add after each one. Mallow hides them in riddles and challenges.{f.keywords.length ? ` ${f.keywords.length} of 20.` : ''}</p></div>
          </div>
          {!group && !minors && <div className="field"><span className="lbl">Ages <span className="muted">(optional, helps pick places that fit)</span></span>
            <div className="grid2 tight">
              {[['planner', f.plannerName || 'You'], ['partner', (f.family ? f.guests[0] : f.partnerName) || 'Them']].map(([k, name]) => (
                <select key={k} aria-label={`${name}: age range`} value={f.ages?.[k] ?? ''} onChange={(e) => set('ages', { ...f.ages, [k]: e.target.value || null })}>
                  <option value="">{name}: age</option>
                  {AGE_RANGES.map((a) => <option key={a} value={a}>{name}: {a}</option>)}
                </select>
              ))}
            </div>
          </div>}
        </>}

        {S === 'Review' && tune && <>
          <h3>{f.family ? 'About the family' : group ? 'About the group' : 'About you two'}</h3>
          <SpeakAbout onAdd={(x) => setF((o) => ({ ...o, interests: [...new Set([...o.interests, ...x.interests])], keywords: [...new Set([...o.keywords, ...x.keywords])].slice(0, 20), limits: [...new Set([...o.limits, ...x.limits])].slice(0, 8), about: [o.about, x.about].filter(Boolean).join(' ').slice(0, 600) }))} />
          {f.about && <p className="note small" style={{ margin: 0 }}>{f.about} <button type="button" className="linkish" onClick={() => set('about', '')}>Remove</button></p>}
          <div className="field"><label>You {group ? 'all' : 'both'} enjoy</label><Chips options={INTERESTS.filter((i) => !f.family || i !== 'romance').map((i) => [i, i[0].toUpperCase() + i.slice(1)])} value={f.interests} onChange={(v) => set('interests', v)} /></div>
          <div className="field"><label>Bonus photo spots <span className="muted small">(optional, extra points)</span></label><TagInput value={f.bonusSpots ?? []} onChange={(v) => set('bonusSpots', v)} max={6} maxLen={80} placeholder="e.g. You Are Loved bench" /></div>
          {!keep && <><div className="field"><label>Puzzle difficulty</label><div className="grid3">
            {[['easy', 'Easy', 'Under a minute'], ['cryptic', 'Cryptic', 'A riddle'], ['hard', 'Hard', 'Ciphers & anagrams']].map(([v, t, d]) => <Choice key={v} on={f.difficulty === v} onClick={() => set('difficulty', v)} title={t}>{d}</Choice>)}
          </div></div>
          <div className="field"><label>How clues arrive</label><div className="grid2 tight">
            {[['sequence', 'Three clues (best)', 'Code, riddle, then easy'], ['single', 'One clue', `The morning of the ${W.one}`]].map(([v, t, d]) => <Choice key={v} on={f.clueStyle === v} onClick={() => set('clueStyle', v)} title={t}>{d}</Choice>)}
          </div></div>
          <div className="field"><label id="pz-l">The riddle comes as</label>
            <div className="chips" role="radiogroup" aria-labelledby="pz-l">
              {[['riddle', 'A riddle'], ['wordsearch', 'Word search'], ['crossword', 'Mini crossword'], ['mix', 'Mix it up']].map(([v, l]) => <button key={v} type="button" role="radio" className="chip" aria-checked={(f.puzzleStyle ?? 'riddle') === v} onClick={() => set('puzzleStyle', v)}>{l}</button>)}
            </div></div>
          </>}
          {f.vibe !== 'friends' && <div className="field"><label>Tone</label><div className="chips">{[['sweet', 'Sweet (PG)'], ['flirty', 'Flirty (PG-13)']].map(([v, l]) => <button type="button" key={v} className="chip" aria-pressed={f.spice === v} onClick={() => set('spice', v)}>{l}</button>)}</div></div>}
        </>}

      <p className="small wizard-msg" role="status">{tried && !canNext ? blockers[0] : ''}</p>
      <div className="row wizard-nav">
        <button type="button" className="btn ghost" onClick={() => setStep(step - 1)} disabled={step === 0 || busy}>Back</button>
        {step < STEPS.length - 1
          ? <button type="button" className="btn" onClick={() => { if (!canNext) { setTried(true); return; } setTried(false); setStep(step + 1); }} aria-disabled={!canNext}>Next</button>
          : <button type="button" className="btn" onClick={submit} disabled={busy} aria-disabled={!canNext}>{busy ? 'Planning…' : `Plan our ${f.planCount === 1 ? W.one : W.many}`}</button>}
      </div>
      </div>
    </main>
  );
}
