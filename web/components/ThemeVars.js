// Sets the page's colors from a theme palette (server-safe: plain style tag).
// surface="partner" gives the invitation its themed blush background; anything else keeps the
// planner's plain ivory page (--page-bg/--page-glow in globals.css), so each side can change alone.
export default function ThemeVars({ palette, surface = 'planner' }) {
  if (!palette) return null;
  // The planner side keeps Mallow's own plum and berry; only the partner side wears the theme's colors.
  const css = surface === 'partner'
    ? `:root{--bg:${palette.bg};--ink:${palette.ink};--accent:${palette.accent};--accent-fill:color-mix(in srgb, ${palette.accent} 80%, ${palette.ink});--accent-text:color-mix(in srgb, ${palette.accent} 62%, ${palette.ink});--soft:${palette.soft};--page-bg:color-mix(in srgb, ${palette.bg} 45%, #fff);--page-glow:1;}`
    : `:root{--soft:${palette.soft};}`;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
