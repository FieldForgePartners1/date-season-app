'use client';
// The favour shop: spend your own marshmallows on IOUs the other person has to honour.
import { useState } from 'react';

export default function FavourShop({ f, names, act }) {
  const nm = { planner: names?.planner || 'Player 1', partner: names?.partner || 'Player 2' };
  const other = { planner: 'partner', partner: 'planner' };
  const [who, setWho] = useState(null);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [price, setPrice] = useState(5);
  const open = f.tickets.filter((t) => !t.done), done = f.tickets.filter((t) => t.done);
  return (
    <section className="card stack shop" aria-labelledby="shop-h">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 id="shop-h" style={{ margin: 0 }}>Favour shop</h2>
        <span className="small muted">Win a Guess-off: +{f.perWin} 🍡</span>
      </div>
      <div className="row" style={{ gap: 8 }}>
        {['planner', 'partner'].map((k) => (
          <button key={k} type="button" className="chip wallet" aria-pressed={who === k} onClick={() => setWho(who === k ? null : k)}>
            {nm[k]} <b>{f.balance[k]} 🍡</b>
          </button>
        ))}
      </div>
      {!who && <p className="small muted" style={{ margin: 0 }}>Tap your name to shop. {nm.planner} and {nm.partner} each have their own marshmallows.</p>}
      {who && (
        <ul className="shop-items">
          {f.items.map((x) => {
            const can = f.balance[who] >= x.price;
            return (
              <li key={x.id}>
                <span>{x.text}{x.custom && <button type="button" className="linkish small" aria-label={`Remove ${x.text}`} onClick={() => act({ action: 'remove', item: x.id })}> ✕</button>}</span>
                <button type="button" className="btn small" disabled={!can} onClick={() => act({ action: 'buy', who, item: x.id }, `${nm[other[who]]} owes ${nm[who]}: ${x.text}!`)}>{x.price} 🍡</button>
              </li>
            );
          })}
        </ul>
      )}
      {adding ? (
        <div className="row" style={{ gap: 8 }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder="Your own favour" aria-label="Your own favour" style={{ flex: '1 1 180px' }} />
          <input type="number" min={1} max={30} value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price in marshmallows" style={{ width: 80 }} />
          <button type="button" className="btn small" onClick={async () => { if (await act({ action: 'add', text, price })) { setText(''); setAdding(false); } }}>Add</button>
        </div>
      ) : <button type="button" className="linkish small" style={{ justifySelf: 'start' }} onClick={() => setAdding(true)}>+ Add your own favour</button>}
      {open.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <p className="eyebrow" style={{ margin: 0 }}>IOUs</p>
          {open.map((t) => (
            <div key={t.id} className="ticket">
              <span><b>{nm[other[t.by]]}</b> owes <b>{nm[t.by]}</b>: {t.text}</span>
              <button type="button" className="btn small ghost" onClick={() => act({ action: 'done', ticket: t.id }, 'Favour honoured. Nice.')}>Done ✓</button>
            </div>
          ))}
        </div>
      )}
      {done.length > 0 && <p className="small muted" style={{ margin: 0 }}>Honoured: {done.slice(0, 5).map((t) => t.text).join(' · ')}{done.length > 5 ? ` and ${done.length - 5} more` : ''}</p>}
    </section>
  );
}
