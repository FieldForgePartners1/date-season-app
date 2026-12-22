'use client';
// One dialog for every pop-up. Rendered on <body> (so nothing on the page can push it off-screen),
// sized to the visible viewport (so the phone keyboard doesn't cover it), focus moves in, Tab stays
// inside, Escape closes, and focus goes back to whatever opened it. The page behind doesn't scroll.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Sheet({ open, onClose, labelledBy, initialFocus, children }) {
  const panel = useRef();
  const opener = useRef(null);
  const [vv, setVv] = useState(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const y = window.scrollY;
    const body = document.body.style;
    const prev = { overflow: body.overflow };
    body.overflow = 'hidden';
    const fit = () => { const v = window.visualViewport; if (v) setVv({ h: v.height, top: v.offsetTop }); };
    fit(); window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit);
    const t = setTimeout(() => {
      const el = (initialFocus?.current) || panel.current?.querySelector(FOCUSABLE) || panel.current;
      el?.focus({ preventScroll: true });
    }, 30);
    return () => {
      clearTimeout(t); body.overflow = prev.overflow;
      window.visualViewport?.removeEventListener('resize', fit); window.visualViewport?.removeEventListener('scroll', fit);
      window.scrollTo(0, y);
      const back = opener.current; if (back && document.contains(back)) back.focus({ preventScroll: true });
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !mounted) return null;
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
    if (e.key !== 'Tab') return;
    const f = [...panel.current.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return createPortal(
    <div className="sheet-back" style={vv ? { top: vv.top, height: vv.h, bottom: 'auto' } : undefined} onKeyDown={onKey}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>{children}</div>
    </div>, document.body);
}
