'use client';
// A date's riddle as a word search or a mini crossword. The answer still goes in the normal
// answer box; these just help you get there.
import { useMemo, useState } from 'react';
import { wordCheck } from '../lib/puzzleCheck';

function WordSearch({ p, onTry }) {
  const n = p.size;
  const [found, setFound] = useState({}); // word -> [cell indexes]
  const [first, setFirst] = useState(null);
  const [msg, setMsg] = useState('');
  const covered = new Set(Object.values(found).flat());
  const done = p.words.every((w) => found[w]);
  const left = done ? [...Array(n * n).keys()].filter((k) => !covered.has(k)).map((k) => p.grid[Math.floor(k / n)][k % n]).join('') : '';
  const tap = (k) => {
    if (first === null) { setFirst(k); setMsg('Now tap the last letter of the word.'); return; }
    if (k === first) { setFirst(null); setMsg(''); return; }
    const [y0, x0, y1, x1] = [Math.floor(first / n), first % n, Math.floor(k / n), k % n];
    const dy = Math.sign(y1 - y0), dx = Math.sign(x1 - x0), len = Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0)) + 1;
    setFirst(null);
    if (!(y0 === y1 || x0 === x1 || Math.abs(y1 - y0) === Math.abs(x1 - x0))) { setMsg('Words run in straight lines. Try again.'); return; }
    const cells = Array.from({ length: len }, (_, i) => (y0 + dy * i) * n + (x0 + dx * i));
    const word = cells.map((c) => p.grid[Math.floor(c / n)][c % n]).join('');
    const hit = p.words.find((w) => !found[w] && (w === word || w === [...word].reverse().join('')));
    if (hit) { setFound({ ...found, [hit]: cells }); setMsg(`Found ${hit}.`); } else setMsg(`“${word}” isn’t on the list.`);
  };
  return (
    <div className="puzzle stack" style={{ gap: 10 }}>
      <p className="small" style={{ margin: 0 }}>Find every word: tap its first letter, then its last. The letters left over, read left to right, top to bottom, spell the answer.</p>
      <div className="ws-grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} role="grid" aria-label="Word search">
        {p.grid.join('').split('').map((ch, k) => (
          <button key={k} type="button" className="ws-cell" data-on={covered.has(k) || undefined} data-first={first === k || undefined} data-left={done && !covered.has(k) || undefined}
            onClick={() => tap(k)} aria-label={`Row ${Math.floor(k / n) + 1}, column ${(k % n) + 1}: ${ch}`}>{ch}</button>
        ))}
      </div>
      <ul className="ws-words">{p.words.map((w) => <li key={w} data-found={!!found[w] || undefined}>{w}</li>)}</ul>
      <p className="small" role="status" style={{ margin: 0 }}>{done ? <>Leftover letters: <strong>{left}</strong> {onTry && <button type="button" className="linkish small" onClick={() => onTry(left)}>Try it as the answer</button>}</> : msg}</p>
    </div>
  );
}

function Crossword({ p, onTry }) {
  const [rows, setRows] = useState(() => p.rows.map((r) => Array(r.length).fill('')));
  const ok = useMemo(() => p.rows.map((r, i) => rows[i].every(Boolean) && wordCheck(p.seed, rows[i].join('')) === r.check), [rows, p]);
  const shaded = p.rows.map((r, i) => rows[i][p.col - r.start] || '·').join('');
  const set = (i, j, v) => {
    const ch = v.toUpperCase().replace(/[^A-Z]/g, '').slice(-1);
    setRows(rows.map((r, a) => (a === i ? r.map((c, b) => (b === j ? ch : c)) : r)));
    if (ch) document.getElementById(`xw-${i}-${j + 1}`)?.focus();
  };
  return (
    <div className="puzzle stack" style={{ gap: 10 }}>
      <p className="small" style={{ margin: 0 }}>Fill in each across word. The shaded column, read down, spells the answer.</p>
      <div className="xw" style={{ gridTemplateColumns: `1.6rem repeat(${p.width}, minmax(0, 2.1rem))` }}>
        {p.rows.map((r, i) => (
          <div key={i} className="xw-row" style={{ display: 'contents' }}>
            <span className="xw-num" aria-hidden="true">{i + 1}</span>
            {Array.from({ length: p.width }, (_, x) => {
              const j = x - r.start;
              if (j < 0 || j >= r.length) return <span key={x} />;
              return <input key={x} id={`xw-${i}-${j}`} className="xw-cell" data-shade={x === p.col || undefined} data-ok={ok[i] || undefined}
                value={rows[i][j]} maxLength={2} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                aria-label={`${i + 1} across, letter ${j + 1} of ${r.length}`} onChange={(e) => set(i, j, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Backspace' && !rows[i][j]) document.getElementById(`xw-${i}-${j - 1}`)?.focus(); }} />;
            })}
          </div>
        ))}
      </div>
      <ol className="xw-clues small">{p.rows.map((r, i) => <li key={i} data-ok={ok[i] || undefined}>{r.clue} ({r.length}){ok[i] ? ' ✓' : ''}</li>)}</ol>
      <p className="small" role="status" style={{ margin: 0 }}>Shaded letters: <strong>{shaded}</strong>
        {onTry && ok.every(Boolean) && <> <button type="button" className="linkish small" onClick={() => onTry(shaded)}>Try it as the answer</button></>}</p>
    </div>
  );
}

export default function Puzzle({ p, onTry }) {
  const [res, setRes] = useState(null);
  if (!p) return null;
  const tryIt = onTry && (async (w) => { const r = await onTry(w); if (r?.text) setRes(r); }); // none until answers open
  return <>
    {p.kind === 'crossword' ? <Crossword p={p} onTry={tryIt} /> : <WordSearch p={p} onTry={tryIt} />}
    {res && <p className={`guess-res ${res.kind}`} role="status" style={{ margin: '6px 0 0' }}>{res.text}</p>}
  </>;
}
