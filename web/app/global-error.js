'use client';
// The last resort, when even the page frame breaks. It can't rely on the site's styles, so it brings its own.
export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: '48px 20px', fontFamily: 'system-ui, sans-serif', color: '#2B1A22', background: '#FAF7F2' }}>
        <title>Something broke · Mallow</title>
        <main style={{ maxWidth: 520, margin: '0 auto' }}>
          <h1>This page didn’t load</h1>
          <p>It’s on our side, not yours. Your plans are still saved.</p>
          <button type="button" onClick={reset} style={{ minHeight: 48, padding: '0 24px', border: 0, borderRadius: 999, background: '#C84267', color: '#fff', font: 'inherit', fontWeight: 650, cursor: 'pointer' }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
