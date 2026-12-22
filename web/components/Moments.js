// Four themed dates, illustrated (not customer photos), each stamped with Mallow's badge in that
// month's costume. No quotes on these: real words go in the story section, one per real person.
import Mascot from './Mascot';

const SCENES = {
  valentines: { task: 'Toast with your eyes closed. No spills.', pts: 6, quote: 'This was the best date I’ve ever had.' },
  snow: { task: 'Draw a heart in the frost. Photo, quick!', pts: 5, quote: 'We had the best time ever.' },
  leprechaun: { task: 'Bonus spot: copy the mural’s pose.', pts: 8, quote: 'It made the experience so easy.' },
  jester: { task: 'Loser of the last game wears the mask.', pts: 7, quote: null },
};

export default function Moments({ themes }) {
  return (
    <div className="moments">
      {themes.map((t) => {
        const s = SCENES[t.id] ?? { task: 'Your best photo of the night.', pts: 5, quote: null };
        return (
          <figure key={t.id} className="moment" style={{ '--m-bg': t.palette.soft, '--m-accent': t.palette.accent, '--m-ink': t.palette.ink }}>
            <div className="moment-photo">
              <img src={`/moments/${t.id}.webp`} alt={`Illustration: a couple on a ${t.name} date. ${s.task}`} loading="lazy" width="320" height="480" />
              <span className="moment-badge" aria-hidden="true"><span className="moment-mallow"><Mascot theme={t.id} palette={t.palette} mood="cheer" label="" /></span></span>
            </div>
            <figcaption><span className="moment-theme">{t.name}</span><span>{s.task}</span></figcaption>
          </figure>
        );
      })}
    </div>
  );
}
