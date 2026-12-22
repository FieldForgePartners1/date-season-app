import { THEMES } from '@date-season/engine/themes';
import StartWizard from './StartWizard';

export const metadata = { title: 'Plan a season · Date Season' };

export default function Start() {
  const themes = Object.entries(THEMES).map(([id, t]) => ({ id, name: t.name, palette: t.palette, costume: t.mascot.costume, voice: t.voice }));
  return <StartWizard themes={themes} />;
}
