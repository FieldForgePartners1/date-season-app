'use client';
// Homepage "The legend of Mallow": a 20-second video with its captions burned in.
// Shows the cover; a click anywhere on it plays (the round button is just the sign); the browser's own controls appear only once it plays,
// so they never sit on top of the cover's caption.
import { useRef, useState } from 'react';

export default function LegendVideo() {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const play = () => { setPlaying(true); ref.current?.play().catch(() => {}); };
  return (
    <div className="legend-frame">
      <video ref={ref} className="legend-video" src="/legend/mallow-legend.mp4" poster="/legend/mallow-legend.jpg"
        controls={playing} playsInline preload="none" width={1280} height={720}
        aria-label="The legend of Mallow, a 20-second animated story" />
      {!playing && (
        <button type="button" className="legend-cover" onClick={play} aria-label="Play the legend of Mallow">
          <span className="legend-play" aria-hidden="true">▶</span>
        </button>
      )}
    </div>
  );
}
