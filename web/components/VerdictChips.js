'use client';
// The one rating Mallow learns from. Tapping the pressed one takes it back.
export default function VerdictChips({ value, onPick, label }) {
  return (
    <div className="row" style={{ gap: 8 }} role="group" aria-label={label}>
      {[['more', 'More of this'], ['less', 'Less of this']].map(([k, l]) => (
        <button key={k} type="button" className="chip" aria-pressed={value === k} onClick={() => onPick(value === k ? null : k)}>{l}</button>
      ))}
    </div>
  );
}
