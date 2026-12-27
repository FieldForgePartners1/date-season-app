'use client';
// Post one photo or video from the Memory Jar. The web can't post straight into Instagram or Snapchat, so the phone's own
// share sheet does it: every app on the phone is there. Without a share sheet (most computers) the file downloads and
// the sites open from here. Only the file itself is ever shared. Its address holds the plan's private link.
import { useEffect, useRef, useState } from 'react';

const SITES = [['Instagram', 'https://www.instagram.com/'], ['Facebook', 'https://www.facebook.com/'], ['Snapchat', 'https://www.snapchat.com/web']];
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };

async function fetchFile(src, kind) {
  const r = await fetch(src);
  if (!r.ok) throw new Error('not found');
  const blob = await r.blob();
  const type = blob.type.split(';')[0];
  return new File([blob], `mallow-memory.${EXT[type] ?? (kind === 'photo' ? 'jpg' : 'mp4')}`, { type });
}

function download(file) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Use with key={memory.id}, so each photo starts fresh.
export default function ShareMemory({ src, kind, minors = false }) {
  const [state, setState] = useState(''); // '' | 'getting' | 'ready' | 'sites' | 'error'
  const file = useRef(null);
  // A photo is on screen already, so having it in hand costs nothing. Phones only open the share sheet right after a tap.
  useEffect(() => { if (kind === 'photo') fetchFile(src, kind).then((f) => { file.current = f; }).catch(() => {}); }, [src, kind]);

  async function share() {
    try {
      if (!file.current) { setState('getting'); file.current = await fetchFile(src, kind); }
    } catch { setState('error'); return; }
    const data = { files: [file.current] };
    if (!navigator.canShare?.(data)) { download(file.current); setState('sites'); return; }
    try { await navigator.share(data); setState(''); } catch (e) {
      if (e.name === 'AbortError') setState(''); // they closed the sheet
      else if (e.name === 'NotAllowedError' && state !== 'ready') setState('ready'); // a long video outlived the tap: one more tap
      else { download(file.current); setState('sites'); }
    }
  }

  return (
    <div className="mem-share">
      <button type="button" className="btn small" disabled={state === 'getting'} onClick={share}>
        {state === 'getting' ? 'Getting it ready…' : state === 'ready' ? 'Ready. Tap to share' : `Share this ${kind}`}
      </button>
      <p className="small muted" role="status">
        {state === 'sites' ? <>Your {kind} is downloading. Add it to a post on {SITES.map(([n, href], i) => <span key={n}>{i > 0 && (i === SITES.length - 1 ? ' or ' : ', ')}<a href={href} target="_blank" rel="noreferrer">{n}</a></span>)}.</>
          : state === 'error' ? `That ${kind} didn’t load. Check your connection and try again.`
          : `Instagram, Snapchat, Facebook or any app you use. Mallow can’t take back a post, so ask ${minors ? 'a parent of any child' : 'the others'} in it first.`}
      </p>
    </div>
  );
}
