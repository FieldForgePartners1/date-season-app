// Sets the page's colours from a theme palette (server-safe: plain style tag).
export default function ThemeVars({ palette }) {
  if (!palette) return null;
  const css = `:root{--bg:${palette.bg};--ink:${palette.ink};--accent:${palette.accent};--soft:${palette.soft};}`;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
