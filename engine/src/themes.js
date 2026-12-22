// Theme packs. One mascot, Mallow, in a new costume per theme. The engine uses `voice` and `motifs` to write
// copy that fits; the app uses the rest to change how the whole experience looks and behaves.
// Every field the app reads is plain data, so a new theme is a new entry here, not new code.

export const MASCOT_NAME = 'Mallow';

export const THEMES = {
  valentines: {
    name: 'Valentine',
    shelf: 'seasonal', // seasonal shelf: Feb; also any-time
    palette: { bg: '#FFF4F2', ink: '#3A1020', accent: '#E0315B', soft: '#FFC9D3' },
    mascot: { costume: 'tiny cupid wings and a heart-tipped bow', idle: 'floats and fiddles with an arrow' },
    reveal: 'an envelope with a wax seal; the keyword melts the seal and the card slides out',
    confetti: 'hearts and paper petals',
    wrongAnswer: 'mascot misfires an arrow that bonks off the screen',
    sound: 'soft chime and a paper rustle',
    voice: 'warm, teasing, a little old-fashioned love-letter',
    motifs: ['letters', 'arrows', 'roses', 'secrets', 'sweets'],
  },
  snow: {
    name: 'First Snow',
    shelf: 'seasonal', // Dec-Jan; any-time
    palette: { bg: '#EEF5FB', ink: '#0F2A3D', accent: '#3C8DC5', soft: '#D7E9F7' },
    mascot: { costume: 'a scarf three sizes too long and earmuffs', idle: 'shivers, then catches a snowflake on its tongue' },
    reveal: 'a frosted window; rubbing the screen clears the frost, the keyword shatters the ice',
    confetti: 'snowflakes that drift and settle at the bottom of the screen',
    wrongAnswer: 'mascot gets hit by a snowball from off-screen',
    sound: 'crunchy footsteps and a sleigh bell',
    voice: 'cozy, playful, mittens-and-cocoa',
    motifs: ['frost', 'footprints', 'warm hands', 'lights', 'hideaways'],
  },
  leprechaun: {
    name: 'Lucky Streak',
    shelf: 'seasonal', // March; any-time
    palette: { bg: '#F1F8EE', ink: '#14301B', accent: '#2E9B4E', soft: '#F6D86B' },
    mascot: { costume: 'a buckled hat and a pocket full of gold', idle: 'flips a coin and loses it' },
    reveal: 'a pot of gold; the keyword tips it over and the details spill out as coins',
    confetti: 'gold coins and four-leaf clovers',
    wrongAnswer: 'mascot hides behind a toadstool and shakes its head',
    sound: 'coin jingle and a fiddle sting',
    voice: 'mischievous, a trickster who wants you to win',
    motifs: ['luck', 'gold', 'rainbows', 'riddles', 'hidden things'],
  },
  jester: {
    name: 'Masquerade',
    shelf: 'seasonal', // Mardi Gras; any-time
    palette: { bg: '#F6F0FB', ink: '#24123A', accent: '#7A3CC5', soft: '#F2C744' },
    mascot: { costume: 'a three-pointed jester hat with bells and a half-mask', idle: 'juggles, drops one, pretends it meant to' },
    reveal: 'a masked card; the keyword pulls the mask off',
    confetti: 'beads and streamers in purple, green and gold',
    wrongAnswer: 'mascot honks a tiny horn',
    sound: 'bells and a brass flourish',
    voice: 'theatrical, playful, a little over the top',
    motifs: ['masks', 'parades', 'disguises', 'music', 'feasts'],
  },
};

export function themeFor(id) {
  const t = THEMES[id];
  if (!t) throw new Error(`Unknown theme "${id}". Known: ${Object.keys(THEMES).join(', ')}`);
  return t;
}
