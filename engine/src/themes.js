// Theme packs. One mascot, Mallow, in a new costume per theme. The engine uses `voice` and `motifs` to write
// copy that fits; the app uses the rest to change how the whole experience looks and behaves.
// `pitch` is what people read when they pick one. `clues` and `play` tell the clue writer how this theme's
// riddles and challenges differ from the others'. People choose a theme; it never follows the calendar.
// `twist` is how it plays when the date's own day is warm or cold (climate.js decides, per date and place), since
// anyone can pick any theme in any month. `places` is what it nudges the choice of places toward (nudge.js).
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
    twist: {
      warm: 'letters from a long, hot afternoon: shade, paper fans, sweets that melt before they are shared',
      cold: 'letters written by a warm window: sealed envelopes, gloves, something sweet from an oven',
    },
    places: {
      recipes: ['candlelit-at-home', 'golden-hour-dessert', 'make-something', 'slow-down', 'pick-for-each-other', 'pick-a-story'],
      categories: ['florist', 'tea_house', 'chocolate_shop', 'chocolate_cafe', 'book_store', 'garden', 'botanical_garden', 'french_restaurant'],
      words: /\b(chocolates?|romantic|candle\w*|roses?|gardens?|courtyard|patisserie|love)\b/i,
    },
  },
  snow: {
    name: 'First Snow',
    palette: { bg: '#EEF5FB', ink: '#0F2A3D', accent: '#3C8DC5', soft: '#D7E9F7' },
    mascot: { costume: 'a scarf three sizes too long and earmuffs', idle: 'shivers, then catches a snowflake on its tongue' },
    reveal: 'a frosted window; rubbing the screen clears the frost, the keyword shatters the ice',
    confetti: 'snowflakes that drift and settle at the bottom of the screen',
    wrongAnswer: 'mascot gets hit by a snowball from off-screen',
    sound: 'crunchy footsteps and a sleigh bell',
    voice: 'hushed and gleeful, like the morning school is called off',
    pitch: 'Snow-day games, snowed-in codes, clues like footprints.',
    clues: 'each clue is a trail of small observations, footprint by footprint, where only the last one gives the answer its shape',
    play: 'snow-day play that needs no snow: freezing like statues, penguin walks, paper snowballs, snow angels against a wall, silent footsteps, beating something before it melts. The snow idea must be in the action itself: a challenge that is only cozy, sweet or slow does not count',
    motifs: ['frost', 'footprints', 'snow days', 'snowballs', 'hideaways'],
    twist: {
      warm: 'snow in the wrong season, and that is the joke: Mallow brought winter along in a cooler. Brain freeze, things that melt too fast, air conditioning as the North Pole. Never cocoa, mittens, cold hands or warming up',
      cold: 'a snow day whether or not any snow falls: cocoa, breath like a dragon, winter lights, a hideaway to thaw out in',
    },
    places: {
      recipes: ['ice-then-sweet', 'movie-and-dessert'],
      categories: ['ice_skating_rink'],
      words: /\b(snow\w*|ice skating|igloo|alpine|frozen)\b/i,
      warm: { recipes: ['golden-hour-dessert', 'animals-and-ice-cream', 'museum-and-ice-cream'], categories: ['ice_cream_shop', 'frozen_yogurt_shop', 'aquarium'], words: /\b(shaved ice|snow ?cones?|gelato|sorbet|italian ice|ice cream|frozen custard|slush\w*)\b/i },
      cold: { recipes: ['culture-and-coffee', 'library-hunt', 'slow-down', 'candlelit-at-home'], categories: ['tea_house', 'chocolate_cafe', 'bakery', 'ramen_restaurant'], words: /\b(hot chocolate|cocoa|fireplace|cozy|soups?|ramen|fondue|lights)\b/i },
    },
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
    play: 'luck and chance: letting a coin choose (which way, whose order, who goes first), coin flips, lucky finds, streaks and silly forfeits, never money',
    motifs: ['luck', 'gold', 'rainbows', 'riddles', 'hidden things'],
    twist: {
      warm: 'luck in a heat wave: bets on what melts first, the last patch of shade, sun-warmed pennies',
      cold: 'luck in a coat pocket: lost gloves, found coins, bets on whose nose goes red first',
    },
    places: {
      recipes: ['food-crawl', 'game-night-out', 'friendly-rivalry', 'escape-then-dinner', 'play-and-pizza', 'clue-walk', 'day-into-night', 'kid-again'],
      categories: ['bowling_alley', 'miniature_golf_course', 'video_arcade', 'game_store', 'escape_room_center', 'thrift_store'],
      words: /\b(luck\w*|clover|rainbow|gold|games?|arcade|trivia|puzzles?|hidden gem|treasures?)\b/i,
    },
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
    twist: {
      warm: 'a carnival in the heat: paper fans, the lightest disguise that still counts, parades from shade to shade',
      cold: 'a ball behind closed doors: coats as capes, scarves as disguises, grand entrances out of the cold',
    },
    places: {
      recipes: ['dinner-and-a-show', 'live-music-dinner', 'thrift-dress-up', 'day-into-night', 'style-each-other', 'worst-song'],
      categories: ['performing_arts_theater', 'vintage_clothing_store', 'costume_store', 'jazz_club', 'live_music_venue', 'concert_hall'],
      words: /\b(theat(er|re)|costumes?|opera|circus|live music|jazz|vintage|murals?|stage|piano)\b/i,
    },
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

// How it plays on a warm or cold day. Null on a mild one, or for a date planned before this existed.
export const themeTwist = (id, air) => THEMES[id]?.twist?.[air] ?? null;
