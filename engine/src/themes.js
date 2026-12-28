// Theme packs. One mascot, Mallow, in a new costume per theme. The engine uses `voice` and `motifs` to write
// copy that fits; the app uses the rest to change how the whole experience looks and behaves.
// `pitch` is what people read when they pick one. `clues` and `play` tell the clue writer how this theme's
// riddles and challenges differ from the others'. People choose a theme; it never follows the calendar.
// A new theme also needs a coded message (web/lib/cipher.js), games and facts (web/lib/themeData.js).

export const MASCOT_NAME = 'Mallow';

export const THEMES = {
  valentines: {
    name: 'Valentine',
    palette: { bg: '#FFF4F2', ink: '#3A1020', accent: '#E0315B', soft: '#FFC9D3' },
    mascot: { costume: 'tiny cupid wings and a heart-tipped bow', idle: 'floats and fiddles with an arrow' },
    reveal: 'an envelope with a wax seal; the keyword melts the seal and the card slides out',
    confetti: 'hearts and paper petals',
    wrongAnswer: 'mascot misfires an arrow that bonks off the screen',
    sound: 'soft chime and a paper rustle',
    voice: 'warm, teasing, a little old-fashioned love-letter',
    pitch: 'Kind notes, small secrets, clues like lost letters.',
    clues: 'each clue reads like a line from an old letter, describing its answer as someone fondly missed (as a friend, when the vibe is friends)',
    play: 'small secrets and kind gestures: notes, compliments, noticing each other',
    motifs: ['letters', 'arrows', 'roses', 'secrets', 'sweets'],
  },
  snow: {
    name: 'First Snow',
    palette: { bg: '#EEF5FB', ink: '#0F2A3D', accent: '#3C8DC5', soft: '#D7E9F7' },
    mascot: { costume: 'a scarf three sizes too long and earmuffs', idle: 'shivers, then catches a snowflake on its tongue' },
    reveal: 'a frosted window; rubbing the screen clears the frost, the keyword shatters the ice',
    confetti: 'snowflakes that drift and settle at the bottom of the screen',
    wrongAnswer: 'mascot gets hit by a snowball from off-screen',
    sound: 'crunchy footsteps and a sleigh bell',
    voice: 'cozy, playful, mittens-and-cocoa',
    pitch: 'Cozy games, snowed-in codes, clues like footprints.',
    clues: 'each clue is a trail of small observations, footprint by footprint, where only the last one gives the answer its shape',
    play: 'cozy and unhurried: warming up, slowing down, noticing small things',
    motifs: ['frost', 'footprints', 'warm hands', 'lights', 'hideaways'],
  },
  leprechaun: {
    name: 'Lucky Streak',
    palette: { bg: '#F1F8EE', ink: '#14301B', accent: '#2E9B4E', soft: '#F6D86B' },
    mascot: { costume: 'a buckled hat and a pocket full of gold', idle: 'flips a coin and loses it' },
    reveal: 'a pot of gold; the keyword tips it over and the details spill out as coins',
    confetti: 'gold coins and four-leaf clovers',
    wrongAnswer: 'mascot hides behind a toadstool and shakes its head',
    sound: 'coin jingle and a fiddle sting',
    voice: 'mischievous, a trickster who wants you to win',
    pitch: 'Coin flips, lucky streaks, clues with a trick in them.',
    clues: 'each clue is a trick question: the obvious reading is wrong, and the right one feels fair once seen',
    play: 'luck and chance: coin flips, lucky finds, streaks and silly forfeits, never money',
    motifs: ['luck', 'gold', 'rainbows', 'riddles', 'hidden things'],
  },
  jester: {
    name: 'Masquerade',
    palette: { bg: '#F6F0FB', ink: '#24123A', accent: '#7A3CC5', soft: '#F2C744' },
    mascot: { costume: 'a three-pointed jester hat with bells and a half-mask', idle: 'juggles, drops one, pretends it meant to' },
    reveal: 'a masked card; the keyword pulls the mask off',
    confetti: 'beads and streamers in purple, green and gold',
    wrongAnswer: 'mascot honks a tiny horn',
    sound: 'bells and a brass flourish',
    voice: 'theatrical, playful, a little over the top',
    pitch: 'Secret roles, masked words, clues in disguise.',
    clues: 'the answer speaks for itself in the first person, in disguise, boasting and bluffing without saying what it is',
    play: 'make-believe: secret roles, disguises, grand announcements, acting it out',
    motifs: ['masks', 'parades', 'disguises', 'music', 'feasts'],
  },
};

export function themeFor(id) {
  const t = THEMES[id];
  if (!t) throw new Error(`Unknown theme "${id}". Known: ${Object.keys(THEMES).join(', ')}`);
  return t;
}

// What the clue writer is told about a theme.
export function themeBrief(id) {
  const t = themeFor(id);
  return { name: t.name, voice: t.voice, motifs: t.motifs, clueStyle: t.clues, challengeStyle: t.play, mascot: `Mallow, wearing ${t.mascot.costume}` };
}
