// "Your photos, stamped": what a photo from a date looks like with Mallow's badge, one card per theme.
// These are illustrations of the stamp, not customer photos, and the page says so.
import Mascot from './Mascot';

const SCENES = {
  valentines: { scene: '🌹🍷', task: 'Toast with your eyes closed. No spills.', pts: 6 },
  snow: { scene: '❄️☕', task: 'Draw a heart in the frost. Photo, quick!', pts: 5 },
  leprechaun: { scene: '🍀🖼️', task: 'Bonus spot: copy the mural’s pose.', pts: 8 },
  jester: { scene: '🎭🎳', task: 'Loser of the last game wears the mask.', pts: 7 },
};

export default function Moments({ themes, site = 'mallowdates.vercel.app' }) {
  return (
    <div className="moments">
      {themes.map((t) => {
        const s = SCENES[t.id] ?? { scene: '📸', task: 'Your best photo of the night.', pts: 5 };
        return (
          <figure key={t.id} className="moment" style={{ '--m-bg': t.palette.soft, '--m-accent': t.palette.accent, '--m-ink': t.palette.ink }}>
            <div className="moment-photo">
              <span className="moment-scene" aria-hidden="true">{s.scene}</span>
              <span className="moment-badge"><span className="moment-mallow"><Mascot theme={t.id} palette={t.palette} mood="cheer" label="" /></span>{site}</span>
            </div>
            <figcaption><span className="moment-theme">{t.name}</span><span>{s.task} <b>+{s.pts}</b></span></figcaption>
          </figure>
        );
      })}
    </div>
  );
}
