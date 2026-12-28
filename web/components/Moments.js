// The four themes, illustrated (not customer photos), each stamped with Mallow in that costume. A card starts
// a plan with that theme already picked; it can be changed on the last step.
import Mascot from './Mascot';

const SCENES = {
  valentines: 'a toast with eyes closed',
  snow: 'drawing in the frost on a window',
  leprechaun: 'copying a mural’s pose',
  jester: 'trying on a mask',
};

export default function Moments({ themes }) {
  return (
    <div className="moments">
      {themes.map((t) => (
        <a key={t.id} className="moment" href={`/start?theme=${t.id}`} style={{ '--m-bg': t.palette.soft, '--m-accent': t.palette.accent, '--m-ink': t.palette.ink }}>
          <span className="moment-photo">
            <img src={`/moments/${t.id}.webp`} alt={`Illustration: ${SCENES[t.id] ?? 'a night out'}`} loading="lazy" width="320" height="480" />
            <span className="moment-badge" aria-hidden="true"><span className="moment-mallow"><Mascot theme={t.id} palette={t.palette} mood="cheer" label="" /></span></span>
          </span>
          <span className="moment-text"><span className="moment-theme">{t.name}</span><span>{t.pitch}</span><span className="moment-go">Plan a date</span></span>
        </a>
      ))}
    </div>
  );
}
