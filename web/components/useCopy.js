'use client';
// Copy to the clipboard and say what really happened: some browsers block it, and "Copied" must be true.
import { useState } from 'react';

export default function useCopy() {
  const [state, setState] = useState(''); // '' | 'ok' | 'failed'
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); setState('ok'); return true; }
    catch { setState('failed'); return false; }
  };
  return { copy, copied: state === 'ok', failed: state === 'failed' };
}
