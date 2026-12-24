'use client';
// Copy to the clipboard and say what really happened: some browsers block it, and "Copied" must be true.
import { useState } from 'react';

// Highlight the exact text being copied, so it's plain what was taken (and Ctrl+C still works if the browser says no).
function highlight(el) {
  if (!el) return;
  if (el.select) { el.focus({ preventScroll: true }); el.select(); return; }
  const r = document.createRange(); r.selectNodeContents(el);
  const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
}

export default function useCopy() {
  const [state, setState] = useState(''); // '' | 'ok' | 'failed'
  const copy = async (text, el) => {
    highlight(el);
    try { await navigator.clipboard.writeText(text); setState('ok'); return true; }
    catch { setState('failed'); return false; }
  };
  return { copy, copied: state === 'ok', failed: state === 'failed' };
}
