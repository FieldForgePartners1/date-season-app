// "Same people, different theme": links that start the next plan with a theme already picked. Goes under the
// one filled button on the "Ready for another?" card.
import { nextDateHref } from '../lib/draft';

export default function TryThemes({ themes = [], town, family, from }) {
  if (!themes.length) return null;
  return (
    <div>
      <p className="small muted" id="try-l" style={{ margin: '0 0 8px' }}>Or try a different theme. The codes, clues and games change with it.</p>
      <div className="chips" role="group" aria-labelledby="try-l">
        {themes.map((t) => <a key={t.id} className="chip" href={nextDateHref(town, family, from, t.id)} title={t.pitch}>{t.name}</a>)}
      </div>
    </div>
  );
}
