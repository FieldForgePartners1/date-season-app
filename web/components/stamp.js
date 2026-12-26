'use client';
// Adds a small badge (Mallow and the name or site address) to photos and videos before they upload, so anything
// shared later carries the brand and the plan's own Mallow (in its theme costume).
// Photos: redrawn on a canvas (max 2400px), saved as JPEG. Videos: replayed into a canvas with the
// badge and re-recorded (needs MediaRecorder; clips over 90 seconds or unsupported phones upload as-is).

import { FIRST_HOST } from '../lib/site.js';

const MAX_SIDE = 2400;
const MAX_VIDEO_SEC = 90;

// Copy the Mallow already on the page (it wears this plan's costume) rather than bundling a renderer.
async function mascotImage() {
  const live = document.querySelector('.stamp-mascot svg') ?? document.querySelector('svg.mascot');
  if (!live) return null;
  const svgEl = live.cloneNode(true);
  svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svgEl.removeAttribute('class');
  svgEl.querySelectorAll('[style]').forEach((n) => n.removeAttribute('style')); // drop gaze/transition offsets
  svgEl.setAttribute('width', '96'); svgEl.setAttribute('height', '112');
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svgEl))}`;
  try { await img.decode(); return img; } catch { return null; }
}

function drawBadge(ctx, w, h, mascot, site, accent) {
  const unit = Math.max(14, Math.round(Math.min(w, h) * 0.035));
  const mh = unit * 2.6, mw = mascot ? mh * (96 / 112) : 0;
  ctx.font = `700 ${unit}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const tw = ctx.measureText(site).width;
  const pad = unit * 0.6, gap = unit * 0.4;
  const bw = pad + mw + gap + tw + pad * 1.4, bh = mh + pad * 0.6;
  const x = w - bw - unit * 0.8, y = h - bh - unit * 0.8;
  ctx.save();
  ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffffff';
  const r = bh / 2;
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + bw, y, x + bw, y + bh, r); ctx.arcTo(x + bw, y + bh, x, y + bh, r); ctx.arcTo(x, y + bh, x, y, r); ctx.arcTo(x, y, x + bw, y, r); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  if (mascot) ctx.drawImage(mascot, x + pad, y + (bh - mh) / 2, mw, mh);
  ctx.fillStyle = accent || '#D9466F'; ctx.textBaseline = 'middle';
  ctx.fillText(site, x + pad + mw + gap, y + bh / 2 + unit * 0.05);
  ctx.restore();
}

// Stamped into people's photos for good, so never the address we are leaving: just the name until there is a new one.
const siteName = () => { const s = process.env.NEXT_PUBLIC_SITE; return s && s !== FIRST_HOST ? s : 'Mallow'; };

export async function stampImage(file, { theme, palette }) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(bmp, 0, 0, w, h);
  drawBadge(ctx, w, h, await mascotImage(), siteName(), palette?.accent);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
  if (!blob) throw new Error('canvas export failed');
  return new File([blob], file.name.replace(/\.\w+$/, '') + '-mallow.jpg', { type: 'image/jpeg' });
}

export async function stampVideo(file, { theme, palette }, onProgress = () => {}) {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported?.(t));
  if (!type) return null;
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.src = url; v.playsInline = true; v.muted = false; v.preload = 'auto';
  try {
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('video unreadable')); });
    if (!v.duration || v.duration > MAX_VIDEO_SEC || !v.videoWidth) return null;
    const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.round(v.videoWidth * k / 2) * 2, h = Math.round(v.videoHeight * k / 2) * 2;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const mascot = await mascotImage();
    const stream = c.captureStream(30);
    // Keep the sound: route the video's audio into the recording (and nowhere else, so it plays silently).
    let audioCtx = null;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaElementSource(v);
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch { /* no audio track or not allowed: silent video */ }
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4_000_000 });
    const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((res) => { rec.onstop = res; });
    let raf;
    const frame = () => { ctx.drawImage(v, 0, 0, w, h); drawBadge(ctx, w, h, mascot, siteName(), palette?.accent); onProgress(Math.round((v.currentTime / v.duration) * 100)); if (!v.ended) raf = requestAnimationFrame(frame); };
    rec.start(500);
    await v.play();
    frame();
    await new Promise((res) => { v.onended = res; setTimeout(res, (v.duration + 5) * 1000); });
    cancelAnimationFrame(raf); rec.stop(); await done; audioCtx?.close();
    const blob = new Blob(chunks, { type: type.split(';')[0] });
    if (blob.size < 1000) return null;
    return new File([blob], file.name.replace(/\.\w+$/, '') + `-mallow.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`, { type: type.split(';')[0] });
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}
