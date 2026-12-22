// Four themed dates, illustrated (not customer photos), each stamped with Mallow's badge.
// H.'s real words from the Christmas hunt sit on three; the fourth is waiting for a pilot couple's.
import Mascot from './Mascot';

const SCENES = {
  valentines: { task: 'Toast with your eyes closed. No spills.', pts: 6, quote: 'This was the best date I’ve ever had.' },
  snow: { task: 'Draw a heart in the frost. Photo, quick!', pts: 5, quote: 'We had the best time ever.' },
  leprechaun: { task: 'Bonus spot: copy the mural’s pose.', pts: 8, quote: 'It made the experience so easy.' },
  jester: { task: 'Loser of the last game wears the mask.', pts: 7, quote: null },
};

export default function Moments({ themes, site = 'mallowdates.vercel.app' }) {
  return (
    <div className="moments">
      {themes.map((t) => {
        const s = SCENES[t.id] ?? { task: 'Your best photo of the night.', pts: 5, quote: null };
        return (
          <figure key={t.id} className="moment" style={{ '--m-bg': t.palette.soft, '--m-accent': t.palette.accent, '--m-ink': t.palette.ink }}>
            <div className="moment-photo">
              <img src={`/moments/${t.id}.webp`} alt={`Illustration: a couple on a ${t.name} date. ${s.task}`} loading="lazy" width="320" height="480" />
              {s.quote
                ? <blockquote className="moment-quote"><span>“{s.quote}”</span><cite>H., after the Christmas hunt</cite></blockquote>
                : <blockquote className="moment-quote open"><span>Your words here?</span><cite>Try a month. Tell us how it went.</cite></blockquote>}
              <span className="moment-badge"><span className="moment-mallow"><Mascot theme={t.id} palette={t.palette} mood="cheer" label="" /></span>{site}</span>
            </div>
            <figcaption><span className="moment-theme">{t.name}</span><span>{s.task} <b>+{s.pts}</b></span></figcaption>
          </figure>
        );
      })}
    </div>
  );
}
